"""Google Gemini API requirement analysis engine + transparent Demo Mode.

Uses the current `google-genai` Interactions API with structured JSON output
against `gemini-helium`. When GEMINI_API_KEY is absent, falls back to a clearly
labelled Demonstration Mode that extracts evidence-linked matches from the
client's actual text without fabricating quotes or claiming live AI execution.
"""

from __future__ import annotations

import re
import uuid
from functools import lru_cache
from typing import Any, Dict, List, Literal, Optional, Tuple

from pydantic import BaseModel, Field

from config import GEMINI_API_KEY, GEMINI_MODEL
from backend.categories import get_category


class RequirementItem(BaseModel):
    requirement_id: str = Field(description="Unique requirement ID like REQ-001.")
    component_id: str = Field(description="Matching visual component ID from the category blueprint, or 'custom_<slug>' for extra client requirements.")
    component_name: str = Field(description="Clear human-readable name of the component or requirement area.")
    status: Literal["confirmed", "unclear", "missing"] = Field(
        description="Strict classification: confirmed (explicitly and sufficiently specified), unclear (mentioned but ambiguous/incomplete), missing (not mentioned at all)."
    )
    original_statement: str = Field(
        description="Exact verbatim quote from the client's original message if mentioned, or empty string if missing. NEVER invent quotes."
    )
    ai_interpretation: str = Field(
        description="Objective summary of what the client actually communicated, or explicit note that nothing was provided."
    )
    missing_information: str = Field(
        description="Specific details that are missing or ambiguous. Empty or 'None — clearly specified' if fully confirmed."
    )
    why_important: str = Field(
        description="Practical explanation of how this impacts scope, cost, architecture, timeline, or quality."
    )
    suggested_question: str = Field(
        description="Clear, polite, ready-to-send question for the professional to ask the client."
    )


class AnalysisPayload(BaseModel):
    project_overview: str = Field(description="Concise 2-3 sentence summary grounded strictly in the client's message.")
    deadlines_constraints: str = Field(description="Explicitly mentioned deadlines, budgets, or constraints, or 'Not specified — to be confirmed'.")
    responsibilities: str = Field(description="Explicitly mentioned client vs provider responsibilities, or 'Not specified — to be confirmed'.")
    requirements: List[RequirementItem] = Field(description="Complete requirement breakdown covering every blueprint component plus any extra requirements found in the text.")


def _normalize_requirement(raw: Dict[str, Any], index: int, blueprint_map: Dict[str, Dict[str, Any]]) -> Dict[str, Any]:
    comp_id = str(raw.get("component_id", "")).strip() or f"custom_{index}"
    bp = blueprint_map.get(comp_id)
    status = str(raw.get("status", "missing")).lower().strip()
    if status not in ("confirmed", "unclear", "missing"):
        status = "unclear"

    orig = str(raw.get("original_statement") or "").strip()
    if status == "missing":
        orig = ""

    return {
        "requirement_id": str(raw.get("requirement_id") or f"REQ-{index:03d}"),
        "component_id": comp_id,
        "component_name": str(raw.get("component_name") or (bp["name"] if bp else comp_id.replace("_", " ").title())),
        "group": bp.get("group", "Additional") if bp else "Additional",
        "status": status,
        "original_statement": orig,
        "ai_interpretation": str(raw.get("ai_interpretation") or "").strip(),
        "missing_information": str(raw.get("missing_information") or "").strip(),
        "why_important": str(raw.get("why_important") or (bp["importance"] if bp else "Clarifying this prevents rework and scope misunderstandings.")),
        "suggested_question": str(raw.get("suggested_question") or "").strip(),
        "is_extra": comp_id not in blueprint_map,
    }


def _build_prompt(category: Dict[str, Any], client_text: str) -> str:
    blueprint_lines = "\n".join(
        f"- id: `{c['id']}` | name: {c['name']} | importance: {c['importance']}"
        for c in category["components"]
    )
    return f"""You are BRIRE, a strict, evidence-first requirement verification analyst.

Service Category: {category['name']}

Category Blueprint Components (you MUST include every single one of these component_ids in your output):
{blueprint_lines}

Original Client Message (DO NOT ALTER, INVENT, OR EXTRAPOLATE BEYOND THIS TEXT):
\"\"\"
{client_text}
\"\"\"

STRICT CLASSIFICATION RULES:
1. NEVER invent client requirements or mark assumptions as confirmed.
2. `confirmed` (GREEN): ONLY when the client explicitly provides clear, actionable information for this component. Quote the exact verbatim phrase in `original_statement`.
3. `unclear` (YELLOW): When the client mentions this component vaguely, partially, or with ambiguous adjectives (e.g., "modern", "clean", "maybe", "somehow", "around", "looking great") without defining concrete specs. Quote the exact ambiguous phrase in `original_statement`.
4. `missing` (RED): When the client does NOT mention this component at all. Set `original_statement` to an empty string `""` and state clearly in `ai_interpretation` that it was not mentioned.
5. You may add extra requirements beyond the blueprint if the client explicitly mentions something important not covered by the blueprint (use `component_id` like `custom_seo` or `custom_accessibility`).
6. Keep `suggested_question` specific, concise, professional, and ready to copy-paste into a client email.
7. Include a strictly factual `project_overview`, `deadlines_constraints`, and `responsibilities` (mark unmentioned details as "Not specified — to be confirmed").
"""


def _get_category_analysis(category_id: str, client_text: str) -> Tuple[Dict[str, Any], str, str, str]:
    """Cached inner analysis function for repeated briefs."""
    return _analyze_with_gemini_uncached(category_id, client_text)


@lru_cache(maxsize=32)
def _analyze_cached(category_id: str, client_text: str) -> Tuple[Dict[str, Any], str, str, str]:
    return _get_category_analysis(category_id, client_text)


def analyze_with_gemini(category_id: str, client_text: str) -> Tuple[Dict[str, Any], str, str, str]:
    """Run requirement analysis via Gemini API if configured, else transparent Demo Mode.

    Returns (analysis_dict, mode, model_used, note)
      mode: 'gemini' | 'demo'
    """
    return _analyze_cached(category_id, client_text)


def _analyze_with_gemini_uncached(category_id: str, client_text: str) -> Tuple[Dict[str, Any], str, str, str]:
    category = get_category(category_id)
    blueprint_map = {c["id"]: c for c in category["components"]}

    if GEMINI_API_KEY:
        try:
            from google import genai

            client = genai.Client(
                api_key=GEMINI_API_KEY,
                http_options={"timeout": 45000},
            )
            prompt = _build_prompt(category, client_text)

            interaction = client.interactions.create(
                model=GEMINI_MODEL,
                input=prompt,
                response_format={
                    "type": "text",
                    "mime_type": "application/json",
                    "schema": AnalysisPayload.model_json_schema(),
                },
            )
            parsed = AnalysisPayload.model_validate_json(interaction.output_text)
            raw_items = [item.model_dump() for item in parsed.requirements]

            # Ensure every blueprint component is present
            seen_ids = {r.get("component_id") for r in raw_items}
            next_idx = len(raw_items) + 1
            for comp in category["components"]:
                if comp["id"] not in seen_ids:
                    raw_items.append({
                        "requirement_id": f"REQ-{next_idx:03d}",
                        "component_id": comp["id"],
                        "component_name": comp["name"],
                        "status": "missing",
                        "original_statement": "",
                        "ai_interpretation": f"The client did not mention {comp['name'].lower()} in their original message.",
                        "missing_information": f"Full specification for {comp['name']} is absent.",
                        "why_important": comp["importance"],
                        "suggested_question": f"Could you clarify your expectations and requirements for {comp['name']}?",
                    })
                    next_idx += 1

            normalized = [_normalize_requirement(item, i + 1, blueprint_map) for i, item in enumerate(raw_items)]
            return (
                {
                    "project_overview": parsed.project_overview,
                    "deadlines_constraints": parsed.deadlines_constraints,
                    "responsibilities": parsed.responsibilities,
                    "requirements": normalized,
                },
                "gemini",
                GEMINI_MODEL,
                f"Live AI analysis powered by Google Gemini ({GEMINI_MODEL}).",
            )
        except Exception as exc:
            # Never pretend Gemini succeeded when a call failed.
            demo = _run_demo_analysis(category, client_text)
            return (
                demo,
                "demo",
                "demo-heuristic-v1",
                f"Gemini API call failed ({type(exc).__name__}: {str(exc)[:140]}). Switched to clearly labelled Demonstration Mode so you can still explore the workspace.",
            )

    demo = _run_demo_analysis(category, client_text)
    return (
        demo,
        "demo",
        "demo-heuristic-v1",
        "Demonstration Mode — GEMINI_API_KEY is not set in the backend .env file. Results use deterministic text-matching rules on your actual input rather than live Gemini AI.",
    )


# ---------------------------------------------------------------------------
# Transparent Demonstration Mode (evidence-linked sentence matching)
# ---------------------------------------------------------------------------

_COMPONENT_RULES: Dict[str, Dict[str, Any]] = {
    # Website
    "header": {
        "keywords": ["header", "logo", "brand", "skincare", "verdant", "top bar"],
        "ambiguous": ["logo", "brand", "clean"],
        "confirmed_hints": ["svg", "logo provided", "brand name", "verdant glow"],
        "question": "Will you supply vector logo files (SVG/PNG) and should the header include a search bar, announcement ribbon, or cart icon?",
        "missing_info": "Logo file format, header height/stickiness, announcement bar, and utility icons (search/cart/account)."
    },
    "navigation": {
        "keywords": ["navigation", "nav", "menu", "pages", "shop, about", "topbar", "top navigation"],
        "ambiguous": ["simple menu", "few pages"],
        "confirmed_hints": ["shop", "about us", "contact", "navigation bar"],
        "question": "Are those the only top-level navigation items, or do you also need dropdown categories, FAQ, Blog, or Order Tracking?",
        "missing_info": "Sub-menu hierarchy, dropdown categories, mega-menu vs simple links, and footer-only links."
    },
    "hero": {
        "keywords": ["hero", "banner", "headline", "above the fold", "showcase"],
        "ambiguous": ["strong", "eye-catching", "cool", "nice"],
        "confirmed_hints": ["bestseller serum", "headline", "banner"],
        "question": "Should the hero use static photography, video, or a slider? What exact headline, subcopy, and primary button text do you want?",
        "missing_info": "Final hero copy, CTA destination, background media format (photo vs video), and whether client supplies imagery."
    },
    "design_direction": {
        "keywords": ["modern", "minimal", "clean", "style", "aesthetic", "theme", "dark", "light", "vibrant", "luxury", "sleek"],
        "ambiguous": ["modern", "clean", "nice", "sleek", "professional", "great", "attractive", "fresh", "contemporary"],
        "confirmed_hints": ["hex", "#", "figma", "brand guidelines", "font"],
        "question": "Could you share 2–3 reference websites you love and confirm your exact brand colours, typography, and light/dark preference?",
        "missing_info": "Concrete colour codes (HEX), fonts, visual mood references, and photography style."
    },
    "homepage": {
        "keywords": ["homepage", "home page", "landing page", "sections", "bestseller", "testimonials", "featured"],
        "ambiguous": ["clean homepage", "simple homepage", "nice layout"],
        "confirmed_hints": ["hero banner", "featured", "testimonials"],
        "question": "Beyond the hero banner, which homepage sections are required (e.g., bestsellers, reviews, ingredient story, Instagram feed, newsletter)?",
        "missing_info": "Exact section order, copy ownership, social proof/reviews, and newsletter capture."
    },
    "about": {
        "keywords": ["about", "founder", "story", "mission", "certifications", "team", "company", "sustainability"],
        "ambiguous": ["brief", "short", "share our story"],
        "confirmed_hints": ["founder story", "sustainability certifications", "mission"],
        "question": "Will you provide the final founder bio, team photos, and certification badge assets to display on the About page?",
        "missing_info": "Written story copy, team headshots, press mentions, and official certification badge assets."
    },
    "products": {
        "keywords": ["product", "products", "catalog", "e-commerce", "ecommerce", "shop", "store", "cleansers", "serums", "moisturizers", "cart"],
        "ambiguous": ["around", "roughly", "about", "few"],
        "confirmed_hints": ["25 products", "cleansers, serums", "variants", "skus"],
        "question": "Do products have variants (size, scent, bundle)? Do you need filtering, wishlist, stock tracking, subscriptions, or product reviews?",
        "missing_info": "Exact SKU count, variants, pricing/tax rules, shipping zones, inventory sync, and product photography readiness."
    },
    "login": {
        "keywords": ["login", "sign in", "account", "register", "signup", "sign up", "member", "customer portal", "profile"],
        "ambiguous": ["maybe", "optional", "if needed"],
        "confirmed_hints": ["oauth", "google login", "email/password", "sso"],
        "question": "Should shoppers be required to create an account to purchase, or allow guest checkout? Do you need social login or order history?",
        "missing_info": "Guest checkout vs mandatory login, password reset, social login, and loyalty/account features."
    },
    "payment": {
        "keywords": ["payment", "checkout", "stripe", "paypal", "razorpay", "card", "credit card", "gateway", "billing", "pay"],
        "ambiguous": ["online payment", "accept cards"],
        "confirmed_hints": ["stripe", "paypal", "razorpay", "shopify payments", "apple pay"],
        "question": "Which payment gateway(s) should we integrate (e.g., Stripe, PayPal, Razorpay, Apple Pay), and which currencies, taxes, and refund rules apply?",
        "missing_info": "Payment provider, accepted currencies, tax/VAT calculation, discount codes, and PCI/invoice requirements."
    },
    "contact": {
        "keywords": ["contact", "form", "inquiry", "reach us", "email", "support", "chat", "whatsapp", "map"],
        "ambiguous": ["reach us", "contact form"],
        "confirmed_hints": ["crm", "hubspot", "zendesk", "fields"],
        "question": "Which fields should the contact form collect, which email/CRM should receive submissions, and do you need live chat or a store map?",
        "missing_info": "Required form fields, notification email/CRM target, spam protection (CAPTCHA), and response-time messaging."
    },
    "footer": {
        "keywords": ["footer", "privacy", "terms", "legal", "sitemap", "cookie", "gdpr", "newsletter", "social"],
        "ambiguous": ["standard footer", "usual links"],
        "confirmed_hints": ["privacy policy", "terms of service", "gdpr"],
        "question": "Will you supply the Privacy Policy, Terms, Shipping & Return policies, social links, and newsletter platform (e.g., Klaviyo/Mailchimp)?",
        "missing_info": "Legal policy documents, cookie consent banner, social profile URLs, and newsletter integration."
    },
    "responsive": {
        "keywords": ["mobile", "responsive", "tablet", "phone", "instagram", "desktop", "android", "ios"],
        "ambiguous": ["look great on mobile", "mobile friendly"],
        "confirmed_hints": ["breakpoints", "wcag", "pwa"],
        "question": "Beyond mobile and desktop responsiveness, do you have specific target browsers, speed (Core Web Vitals), or WCAG accessibility requirements?",
        "missing_info": "Accessibility compliance level (WCAG AA), target browsers, and mobile-specific checkout/menu behaviour."
    },
    # House
    "floors": {
        "keywords": ["storey", "story", "floor", "floors", "level", "ground floor", "upstairs", "duplex", "bungalow", "plot", "sq ft", "ft"],
        "ambiguous": ["around", "maybe"],
        "confirmed_hints": ["two-storey", "two storey", "single-storey", "40x60"],
        "question": "Are there local setback/FAR zoning rules for the 40x60 ft plot, ceiling height preferences, and do you need a basement or rooftop terrace?",
        "missing_info": "Plot orientation (compass north), soil/slope condition, ceiling heights, and staircase style/placement."
    },
    "bedrooms": {
        "keywords": ["bedroom", "bedrooms", "master", "guest room", "closet", "wardrobe", "kids room"],
        "ambiguous": ["maybe", "decent size"],
        "confirmed_hints": ["4 bedrooms", "walk-in closet", "master bedroom"],
        "question": "What approximate sizes do you expect for each bedroom, and should every bedroom have an attached bathroom and balcony?",
        "missing_info": "Room dimensions, attached vs shared baths, balcony access, and built-in storage requirements."
    },
    "living_room": {
        "keywords": ["living room", "living", "lounge", "hall", "family room", "lawn", "foyer"],
        "ambiguous": ["spacious", "bright", "cozy", "open"],
        "confirmed_hints": ["front lawn", "double height", "open-plan"],
        "question": "Should the living room be open-plan with dining/kitchen, or separated? How many guests should it seat comfortably?",
        "missing_info": "Formal vs family lounge separation, seating capacity, double-height ceiling preference, and TV/fireplace focal wall."
    },
    "kitchen": {
        "keywords": ["kitchen", "dining", "island", "pantry", "utility", "stove", "wet kitchen"],
        "ambiguous": ["maybe", "if it fits", "modern kitchen"],
        "confirmed_hints": ["walk-in pantry", "island", "wet kitchen"],
        "question": "Do you need a closed or open kitchen, a dry+wet kitchen split, walk-in pantry, and what specific appliances must be accommodated?",
        "missing_info": "Open vs closed layout, appliance schedule (built-in oven/dishwasher), exhaust ducting, and pantry/utility room."
    },
    "bathrooms": {
        "keywords": ["bathroom", "bathrooms", "bath", "toilet", "powder room", "washroom", "ensuite", "shower", "tub"],
        "ambiguous": ["few", "nice"],
        "confirmed_hints": ["4 bathrooms", "powder room", "bathtub"],
        "question": "How many total bathrooms and powder rooms do you need, and which ones should include bathtubs, double vanities, or glass showers?",
        "missing_info": "Exact count of attached vs guest powder rooms, fixture tier, and hot-water/solar plumbing."
    },
    "roof": {
        "keywords": ["roof", "rooftop", "terrace", "pitched", "gable", "flat", "slab", "solar"],
        "ambiguous": ["flat-ish", "contemporary", "clean"],
        "confirmed_hints": ["solar panels", "pitched roof", "rcc slab"],
        "question": "Should the roof be an accessible terrace for seating/solar panels, and what drainage/waterproofing or parapet design do you prefer?",
        "missing_info": "Exact roof profile (flat slab vs sloped), rainwater harvesting, solar panel provision, and terrace usability."
    },
    "exterior": {
        "keywords": ["exterior", "facade", "contemporary", "elevation", "lawn", "garden", "boundary", "gate", "cladding"],
        "ambiguous": ["contemporary", "clean", "modern", "small front lawn"],
        "confirmed_hints": ["brick", "stucco", "stone cladding", "boundary wall"],
        "question": "What exterior materials (plaster, stone, timber louvers, exposed concrete) and boundary wall/landscaping elements do you prefer?",
        "missing_info": "Facade finish materials, colour palette, compound wall/gate style, and outdoor seating/landscaping."
    },
    "windows_doors": {
        "keywords": ["window", "windows", "door", "doors", "glass", "glazing", "ventilation", "sliding", "balcony"],
        "ambiguous": ["big windows", "large"],
        "confirmed_hints": ["upvc", "aluminum", "double-glazed", "teak"],
        "question": "Do you have a preference for window frame materials (aluminum/uPVC/wood), double glazing for noise/heat, and smart security doors?",
        "missing_info": "Frame material, glazing spec, insect screens, security grills/shutters, and main door style."
    },
    "parking": {
        "keywords": ["parking", "garage", "car", "cars", "carport", "driveway", "ev", "porch"],
        "ambiguous": ["enough space", "some parking"],
        "confirmed_hints": ["2 cars", "covered parking", "garage"],
        "question": "Should the 2-car parking be an enclosed garage with shutter door or an open covered carport? Should we wire an EV charger?",
        "missing_info": "SUV vs sedan bay dimensions, enclosed vs open portico, EV charger circuit, and visitor parking."
    },
    # Interior
    "furniture": {
        "keywords": ["furniture", "sofa", "chair", "armchair", "seating", "table", "tv unit", "cabinet", "shelf", "bed"],
        "ambiguous": ["comfortable", "some"],
        "confirmed_hints": ["l-shaped sofa", "6 people", "accent armchair"],
        "question": "What are the exact room clearances for the L-shaped sofa, coffee table, and media console? Are any existing pieces being kept?",
        "missing_info": "Existing furniture to retain, custom carpentry vs retail sourcing, coffee/side table specs, and storage needs."
    },
    "lighting": {
        "keywords": ["lighting", "light", "lights", "lamp", "chandelier", "warm", "led", "dimmer", "pendant", "cove"],
        "ambiguous": ["warm layered lighting", "nice lighting", "mood lighting"],
        "confirmed_hints": ["2700k", "3000k", "dimmer", "track lighting"],
        "question": "Do you want smart dimmable scenes, false-ceiling cove lighting, recessed spots, or decorative floor/pendant lamps? Any ceiling wiring constraints?",
        "missing_info": "Ceiling height/false ceiling approval, colour temperature (K), dimming/smart home integration, and fixture budget."
    },
    "flooring": {
        "keywords": ["floor", "flooring", "tile", "tiles", "wood", "oak", "marble", "vinyl", "rug", "carpet", "dog", "pet", "retriever"],
        "ambiguous": ["durable floor", "good flooring"],
        "confirmed_hints": ["lvp", "porcelain", "engineered oak", "hardwood"],
        "question": "For pet durability, would you prefer scratch-resistant porcelain wood-look tiles, luxury vinyl plank (LVP), or matte stone? Include an area rug?",
        "missing_info": "Exact material choice, finish (matte/satin), subfloor condition, skirting profile, and washable rug dimensions."
    },
    "walls": {
        "keywords": ["wall", "walls", "paint", "wallpaper", "panelling", "panel", "plaster", "texture", "accent wall"],
        "ambiguous": ["haven't picked", "neutral", "clean"],
        "confirmed_hints": ["limewash", "fluted wood", "matte paint"],
        "question": "Would you like smooth matte painted walls throughout, or a feature wall (fluted oak panels, limewash plaster, or stone cladding)?",
        "missing_info": "Exact wall paint finish/brand, feature wall treatment, TV mounting concealment, and acoustic needs."
    },
    "windows": {
        "keywords": ["window", "windows", "curtain", "curtains", "blinds", "drapery", "sheer", "shades", "blackout"],
        "ambiguous": ["haven't picked", "maybe"],
        "confirmed_hints": ["motorized", "blackout", "linen sheers"],
        "question": "Do you need blackout curtains for movie nights paired with daytime sheers? Are motorized tracks or recessed pelmets desired?",
        "missing_info": "Light-filtering vs blackout needs, manual vs motorized tracks, window measurements, and fabric preference."
    },
    "decorations": {
        "keywords": ["decor", "decorations", "art", "artwork", "painting", "plants", "accessories", "styling", "mirror"],
        "ambiguous": ["haven't picked", "minimal", "some"],
        "confirmed_hints": ["framed prints", "indoor plants", "sculpture"],
        "question": "Do you have a separate styling budget for framed artwork, ceramics, cushions, and live plants, or personal pieces you want displayed?",
        "missing_info": "Personal heirloom pieces, art budget/style (abstract vs photography), and plant maintenance preferences."
    },
    "color_scheme": {
        "keywords": ["colour", "color", "palette", "beige", "cream", "oak", "neutral", "warm", "tones"],
        "ambiguous": ["cozy warm minimalist", "warm"],
        "confirmed_hints": ["beige, cream", "light oak"],
        "question": "Which metal hardware accent should pair with beige, cream, and light oak (brushed brass, matte black, or aged bronze)?",
        "missing_info": "Metal finish accents, exact paint swatch codes, and contrast colour tolerance."
    },
    # Graphic
    "logo": {
        "keywords": ["logo", "mark", "icon", "svg", "brand mark", "emblem"],
        "ambiguous": ["include our logo"],
        "confirmed_hints": ["svg logo", "vector", "top"],
        "question": "Do you also have white/monochrome logo variants for dark backgrounds and clear-space brand guidelines?",
        "missing_info": "Dark/light logo variants, minimum print size, and brand clear-space rules."
    },
    "typography": {
        "keywords": ["font", "typography", "headline", "text", "copy", "typeface", "taste the craft"],
        "ambiguous": ["bold", "eye-catching"],
        "confirmed_hints": ["taste the craft", "montserrat", "helvetica"],
        "question": "Do you have licensed brand fonts to use, or should we select commercial-free display and body fonts? Is the body copy finalized?",
        "missing_info": "Font family/licensing, exact event details (venue, ticket URL, sponsors, QR code), and copy hierarchy."
    },
    "colors": {
        "keywords": ["colour", "color", "colors", "palette", "brown", "orange", "earthy", "cmyk", "rgb", "pantone", "hex"],
        "ambiguous": ["warm earthy", "like espresso"],
        "confirmed_hints": ["hex", "#", "pantone", "cmyk"],
        "question": "Please share exact HEX/RGB/CMYK codes for espresso brown and burnt orange, or confirm if we should propose exact swatches.",
        "missing_info": "Exact colour codes, print Pantone spot colours, and background light/dark preference."
    },
    "images": {
        "keywords": ["photo", "photos", "image", "images", "illustration", "illustrations", "artwork", "visual"],
        "ambiguous": ["later this week", "maybe", "some", "a few"],
        "confirmed_hints": ["high-res", "raw files", "stock licensed"],
        "question": "When will the event photos arrive, what resolution are they, and should we budget for custom vector illustrations or licensed stock?",
        "missing_info": "Image delivery deadline, high-res print DPI (300dpi), stock licensing budget, and illustration scope."
    },
    "dimensions": {
        "keywords": ["poster", "size", "dimension", "dimensions", "bleed", "a3", "a4", "carousel", "instagram", "ratio", "pixels", "cm", "inch"],
        "ambiguous": ["poster", "instagram carousel"],
        "confirmed_hints": ["1080x1350", "18x24", "a3", "a2", "3mm bleed"],
        "question": "What exact poster print size (e.g., A2, A3, 18×24 in) and bleed/safe margins does your printer require? How many Instagram carousel slides (4:5 or 1:1)?",
        "missing_info": "Physical print dimensions, bleed & crop marks, and exact number/ratio of Instagram slides."
    },
    "output_format": {
        "keywords": ["format", "pdf", "png", "jpg", "svg", "ai", "psd", "figma", "print-ready", "source file", "deliver"],
        "ambiguous": ["graphics", "files"],
        "confirmed_hints": ["print-ready pdf", "ai", "psd", "figma"],
        "question": "Which final deliverables do you need: print-ready CMYK PDF, PNG/JPG web exports, and editable source files (Illustrator/Figma/InDesign)?",
        "missing_info": "Required export formats, editable source file ownership, and colour profile (CMYK vs sRGB)."
    },
    # Software
    "authentication": {
        "keywords": ["login", "auth", "authentication", "password", "admin", "user access", "role", "roles", "sso", "oauth", "mfa", "permissions"],
        "ambiguous": ["manage user access", "staff should log in"],
        "confirmed_hints": ["oauth", "saml", "mfa", "rbac"],
        "question": "Which exact roles exist (e.g., Admin, Warehouse Manager, Viewer), and do you need SSO (Google/Microsoft), MFA, or password-reset emails?",
        "missing_info": "Role permission matrix, SSO/2FA requirements, session timeout, and user onboarding/invite flow."
    },
    "database": {
        "keywords": ["database", "data", "inventory", "stock", "warehouse", "warehouses", "records", "postgres", "mysql", "mongo", "schema", "backup"],
        "ambiguous": ["3 regional warehouses", "inventory"],
        "confirmed_hints": ["postgresql", "mysql", "audit history", "multi-tenant"],
        "question": "Roughly how many SKUs, daily shipments, and years of historical records must be stored? Is multi-tenancy or daily automated backup required?",
        "missing_info": "Database engine preference, expected data volume, retention policy, and backup/recovery targets (RPO/RTO)."
    },
    "apis": {
        "keywords": ["api", "sync", "shopify", "integration", "webhook", "connect", "third-party", "erp", "shipping"],
        "ambiguous": ["somehow", "sync into the app"],
        "confirmed_hints": ["rest", "graphql", "webhooks", "two-way sync"],
        "question": "Should Shopify order sync be real-time via webhooks (one-way or two-way stock updates), and do you also need carrier APIs (UPS/FedEx/DHL)?",
        "missing_info": "Sync direction, webhook frequency, API error retry strategy, and other ERP/carrier integrations."
    },
    "dashboard": {
        "keywords": ["dashboard", "ui", "stock levels", "alerts", "search", "reports", "analytics", "charts", "export", "csv"],
        "ambiguous": ["live", "quick search"],
        "confirmed_hints": ["low-inventory alerts", "stock levels", "search bar"],
        "question": "How should low-inventory alerts be delivered (in-app, email, Slack)? Do managers need CSV/PDF exports, barcode scanning, or warehouse charts?",
        "missing_info": "Alert notification channels, real-time refresh SLA, export formats, and mobile/tablet warehouse usability."
    },
    "security": {
        "keywords": ["security", "compliance", "encrypt", "encryption", "gdpr", "soc2", "audit", "hipaa", "backup", "penetration"],
        "ambiguous": ["secure", "reliably"],
        "confirmed_hints": ["soc2", "gdpr", "tls", "audit log"],
        "question": "Are there compliance requirements (GDPR, SOC 2, ISO 27001), audit logging needs for stock edits, or IP restriction policies?",
        "missing_info": "Compliance standards, encryption at rest, audit trail retention, and data residency region."
    },
    "deployment": {
        "keywords": ["deploy", "cloud", "host", "hosting", "aws", "gcp", "azure", "docker", "vercel", "uptime", "sla", "ci/cd"],
        "ambiguous": ["reliably on the cloud", "on the cloud"],
        "confirmed_hints": ["aws", "gcp", "azure", "docker", "kubernetes"],
        "question": "Do you have a preferred cloud provider (AWS, GCP, Azure) and existing billing account, plus expected uptime SLA and monthly hosting budget?",
        "missing_info": "Cloud provider, staging vs production environments, CI/CD ownership, monitoring/alerts, and infra budget."
    },
    # Construction
    "foundation": {
        "keywords": ["foundation", "slab", "concrete", "soil", "excavation", "site", "cleared", "flat", "forklift"],
        "ambiguous": ["suitable for forklifts"],
        "confirmed_hints": ["cleared and flat", "polished concrete slab"],
        "question": "Has a geotechnical soil report been completed, and what slab thickness, rebar spec, and forklift axle load rating are required?",
        "missing_info": "Soil bearing test, slab load capacity (PSI), vapor barrier, drainage, and utilities trenching."
    },
    "structure": {
        "keywords": ["structure", "steel", "frame", "mezzanine", "warehouse", "shell", "storey", "sq ft", "roof"],
        "ambiguous": ["small office mezzanine"],
        "confirmed_hints": ["steel frame", "6,500 sq ft", "single-storey"],
        "question": "What clear ceiling height, bay spacing, and exact mezzanine square footage/load rating are needed? Are PE-stamped structural drawings required?",
        "missing_info": "Eave height, structural span, mezzanine area/egress stairs, and crane/loading dock openings."
    },
    "mep": {
        "keywords": ["mep", "electrical", "plumbing", "hvac", "fire", "sprinkler", "lighting", "power", "water"],
        "ambiguous": ["basic", "standard"],
        "confirmed_hints": ["3-phase", "sprinkler", "hvac"],
        "question": "What electrical load (3-phase amps), HVAC tonnage for the office mezzanine, plumbing fixtures, and fire sprinkler requirements apply?",
        "missing_info": "Electrical service capacity, warehouse ventilation/HVAC, restroom count, and fire suppression code."
    },
    "materials": {
        "keywords": ["materials", "metal", "insulated", "panels", "concrete", "steel", "grade", "finish"],
        "ambiguous": ["insulated metal wall panels"],
        "confirmed_hints": ["r-value", "polished concrete", "grade"],
        "question": "What panel R-value/thickness, exterior colour, concrete sealer grade, and preferred manufacturer specs should we price?",
        "missing_info": "Insulation R-value, panel gauge, roof coating, warranty requirements, and approved vendor list."
    },
    "permits": {
        "keywords": ["permit", "permits", "approval", "zoning", "code", "inspection", "city", "austin"],
        "ambiguous": ["austin, tx"],
        "confirmed_hints": ["approved", "permit issued"],
        "question": "Who is responsible for City of Austin site plan, building, fire, and environmental permits — and are zoning approvals already cleared?",
        "missing_info": "Permit filing ownership, zoning verification, utility tap fees, and inspection schedule buffer."
    },
    "safety": {
        "keywords": ["safety", "fencing", "osha", "logistics", "waste", "access", "security"],
        "ambiguous": ["safe"],
        "confirmed_hints": ["osha", "perimeter fence"],
        "question": "Are there site access restrictions, working-hour ordinances, staging area limits, or specific OSHA/safety reporting obligations?",
        "missing_info": "Site perimeter fencing, delivery truck routing, waste haul-off, and safety supervisor requirements."
    },
    "timeline": {
        "keywords": ["timeline", "schedule", "march", "break ground", "deadline", "month", "week", "handover"],
        "ambiguous": ["around march", "next year"],
        "confirmed_hints": ["exact date", "completion"],
        "question": "What is the target substantial completion / occupancy date, and is March ground-breaking contingent on steel lead times and permits?",
        "missing_info": "Exact start/handover dates, milestone penalties, and long-lead steel/panel procurement window."
    },
    "budget": {
        "keywords": ["budget", "cost", "estimate", "price", "payment", "quote", "contingency"],
        "ambiguous": ["cost estimate"],
        "confirmed_hints": ["fixed price", "contingency", "$"],
        "question": "Do you have a target budget range, contingency percentage, and preference between fixed-price, GMP, or cost-plus contracting?",
        "missing_info": "Total budget cap, contract model, payment milestones, and allowance items."
    },
    # Event
    "stage": {
        "keywords": ["stage", "keynote", "speaker", "speakers", "panel", "backdrop", "podium"],
        "ambiguous": ["futuristic"],
        "confirmed_hints": ["4 keynote speakers", "panel discussion", "main stage"],
        "question": "What stage dimensions, branded backdrop/LED screen width, seating for panelists, and green-room requirements do you envision?",
        "missing_info": "Stage size/riser height, ADA ramp, backdrop branding, furniture for panel, and backstage green room."
    },
    "seating": {
        "keywords": ["seating", "guest", "guests", "220", "table", "banquet", "round", "chairs", "capacity"],
        "ambiguous": ["roughly 220", "roughly"],
        "confirmed_hints": ["banquet-style", "round table"],
        "question": "When is the final headcount lock date, how many seats per round table (8 or 10), and do you need reserved VIP front tables?",
        "missing_info": "Confirmed vs estimated headcount, table count/size, VIP section, and accessible aisle spacing."
    },
    "catering": {
        "keywords": ["catering", "lunch", "coffee", "food", "beverage", "vegan", "vegetarian", "dietary", "bar", "menu"],
        "ambiguous": ["some guests", "coffee breaks"],
        "confirmed_hints": ["lunch", "vegetarian/vegan"],
        "question": "Should lunch be plated, buffet, or boxed? Please share exact allergy counts (gluten-free/halal/nut), alcohol service plans, and break count.",
        "missing_info": "Meal service format, bar/beverage policy, exact dietary breakdown, and staffing/tableware."
    },
    "av": {
        "keywords": ["audio", "visual", "av", "mic", "microphone", "screen", "projector", "led", "sound", "stream", "recording"],
        "ambiguous": ["tech"],
        "confirmed_hints": ["wireless mic", "livestream", "led wall"],
        "question": "Do you need lapel vs handheld mics, stage confidence monitors, live streaming/video recording, and an on-site AV engineer with rehearsal?",
        "missing_info": "Microphone count, LED/projection sizing, clickers/timers, livestreaming, and recording deliverables."
    },
    "lighting": {
        "keywords": ["lighting", "light", "blue", "decor", "floral", "centerpiece", "uplighting", "signage", "photo"],
        "ambiguous": ["futuristic", "cool blue lighting"],
        "confirmed_hints": ["dmx", "uplighting", "neon"],
        "question": "Beyond cool blue stage wash, should room uplighting, branded wayfinding signage, table centerpieces, and a photo wall be included?",
        "missing_info": "Room ambiance lighting, floral/centerpiece budget, branded signage, and photo booth."
    },
    "checkin": {
        "keywords": ["check-in", "checkin", "registration", "badge", "badges", "qr", "desk", "welcome", "entrance"],
        "ambiguous": ["arrival"],
        "confirmed_hints": ["qr", "badges", "kiosks"],
        "question": "How will guests check in (QR app, printed list, badge printing on arrival), and how many staff desks are needed for peak arrival?",
        "missing_info": "Registration software, badge/lanyard printing, swag bag distribution, and signage."
    },
    "schedule": {
        "keywords": ["october", "oct", "date", "time", "schedule", "timing", "agenda", "all day", "throughout the day", "hours"],
        "ambiguous": ["throughout the day"],
        "confirmed_hints": ["october 18", "9:00", "5:00"],
        "question": "What are the exact start/end times, door-open time, vendor load-in window, keynote durations, and teardown cutoff?",
        "missing_info": "Start/end hours, load-in/out access, speaker changeover buffers, and post-event reception."
    },
    # Custom / Other
    "scope": {
        "keywords": ["video", "explainer", "90-second", "deliverable", "build", "create", "produce", "animated", "design"],
        "ambiguous": ["around", "rough", "some"],
        "confirmed_hints": ["90-second", "animated explainer video"],
        "question": "What exact animation style (2D motion graphics, 3D, isometric, live-action hybrid), resolution/aspect ratios, and voiceover/music are included?",
        "missing_info": "Style reference, voiceover accent/language, subtitles/captions, and alternate cut-down lengths (15s/30s)."
    },
    "objectives": {
        "keywords": ["goal", "goals", "objective", "purpose", "homepage", "sales deck", "kpi", "outcome", "convert"],
        "ambiguous": ["improve", "better", "boost"],
        "confirmed_hints": ["homepage", "sales decks"],
        "question": "What single action should viewers take after watching (e.g., book a demo, request audit), and how will you measure success?",
        "missing_info": "Primary CTA, target conversion KPI, and key message hierarchy."
    },
    "audience": {
        "keywords": ["audience", "b2b", "directors", "customers", "users", "clients", "real estate", "executive"],
        "ambiguous": ["general", "everyone"],
        "confirmed_hints": ["commercial real estate directors", "b2b"],
        "question": "What technical familiarity do commercial real estate directors have with solar analytics, and what tone should we strike (authoritative, playful, urgent)?",
        "missing_info": "Viewer pain points, tone of voice, and decision-maker objections to address."
    },
    "inputs": {
        "keywords": ["script", "draft", "brand guidelines", "pdf", "assets", "files", "content", "provided"],
        "ambiguous": ["rough script draft"],
        "confirmed_hints": ["brand guidelines pdf", "script draft ready"],
        "question": "Do you need us to rewrite/polish the rough script draft, and can you share editable logos, UI screenshots, and product data charts?",
        "missing_info": "Final script sign-off, editable source brand files, and actual platform UI captures."
    },
    "constraints": {
        "keywords": ["constraint", "compliance", "legal", "brand", "guideline", "accessibility", "restriction"],
        "ambiguous": ["must match"],
        "confirmed_hints": ["wcag", "nda", "legal"],
        "question": "Are there regulatory disclaimers, music licensing limits, accessibility captions, or confidentiality/NDA rules we must follow?",
        "missing_info": "Legal disclaimers, licensing territory, captioning/SRT needs, and approval sign-off stakeholders."
    },
}


def _split_sentences(text: str) -> List[str]:
    parts = re.split(r"(?<=[.!?])\s+|\n+", text.strip())
    return [p.strip() for p in parts if p.strip()]


def _find_best_sentence(sentences: List[str], keywords: List[str]) -> str:
    lower_kw = [k.lower() for k in keywords]
    best = ""
    best_score = 0
    for s in sentences:
        sl = s.lower()
        score = sum(1 for k in lower_kw if re.search(r"\b" + re.escape(k) + r"\b", sl) if len(k) > 2)
        if score == 0:
            score = sum(1 for k in lower_kw if k in sl)
        if score > best_score:
            best_score = score
            best = s
    return best


def _extract_deadline_line(sentences: List[str]) -> str:
    matches = [
        s for s in sentences
        if any(w in s.lower() for w in ["week", "month", "date", "deadline", "launch", "october", "march", "budget", "cost", "$", "usd", "sqft", "sq ft", "plot", "40x60", "next year"])
    ]
    if matches:
        return " | ".join(matches[:2]) + " (additional schedule/budget details to be confirmed)."
    return "Not specified in client message — to be confirmed."


def _run_demo_analysis(category: Dict[str, Any], client_text: str) -> Dict[str, Any]:
    sentences = _split_sentences(client_text)
    requirements: List[Dict[str, Any]] = []

    for idx, comp in enumerate(category["components"], start=1):
        cid = comp["id"]
        rule = _COMPONENT_RULES.get(cid, {})
        keywords = rule.get("keywords", [cid.replace("_", " "), comp["name"].lower()])
        ambiguous_words = rule.get("ambiguous", ["maybe", "around", "rough", "modern", "some", "roughly", "somehow"])
        confirmed_hints = rule.get("confirmed_hints", [])

        matched_sentence = _find_best_sentence(sentences, keywords)
        if not matched_sentence:
            status = "missing"
            orig = ""
            interpretation = f"The client did not mention {comp['name']} in their original message."
            missing_info = rule.get("missing_info", f"Complete specification and expectations for {comp['name']}.")
        else:
            ml = matched_sentence.lower()
            has_ambiguous = any(a.lower() in ml for a in ambiguous_words)
            has_strong_hint = any(h.lower() in ml for h in confirmed_hints)

            if has_strong_hint and not has_ambiguous:
                status = "confirmed"
                interpretation = f"Explicitly referenced with actionable detail for {comp['name']}."
                missing_info = "None critical for initial scope — confirm final assets during kickoff."
            elif has_ambiguous:
                status = "unclear"
                interpretation = f"Mentioned by the client, but includes ambiguous or open-ended phrasing that leaves {comp['name'].lower()} under-defined."
                missing_info = rule.get("missing_info", f"Concrete measurable details for {comp['name']}.")
            elif has_strong_hint:
                # Both hint and ambiguity present -> still treat conservatively as unclear
                status = "unclear"
                interpretation = f"Partially specified for {comp['name']}, though key details remain vague or provisional."
                missing_info = rule.get("missing_info", f"Final confirmation of specs for {comp['name']}.")
            else:
                status = "unclear"
                interpretation = f"Client briefly referenced {comp['name'].lower()}, but did not specify execution details."
                missing_info = rule.get("missing_info", f"Actionable specification for {comp['name']}.")
            orig = matched_sentence

        default_q = rule.get(
            "question",
            f"Could you share your exact requirements, preferences, and constraints for {comp['name']}?",
        )

        requirements.append({
            "requirement_id": f"REQ-{idx:03d}",
            "component_id": cid,
            "component_name": comp["name"],
            "group": comp.get("group", "General"),
            "status": status,
            "original_statement": orig,
            "ai_interpretation": interpretation,
            "missing_information": missing_info,
            "why_important": comp["importance"],
            "suggested_question": default_q,
            "is_extra": False,
        })

    first_sentence = sentences[0] if sentences else client_text[:180]
    overview = (
        f"Client request for {category['name']}: \"{first_sentence}\" "
        f"(Summary generated in Demonstration Mode from the original unaltered text; unmentioned items are flagged rather than assumed.)"
    )

    return {
        "project_overview": overview,
        "deadlines_constraints": _extract_deadline_line(sentences),
        "responsibilities": "Client vs. provider responsibilities are not explicitly divided in the original message — to be confirmed.",
        "requirements": requirements,
    }


def get_engine_status() -> Dict[str, Any]:
    return {
        "gemini_configured": bool(GEMINI_API_KEY),
        "model": GEMINI_MODEL if GEMINI_API_KEY else "demo-heuristic-v1",
        "mode": "gemini" if GEMINI_API_KEY else "demo",
    }
