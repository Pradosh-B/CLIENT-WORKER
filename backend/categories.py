"""Modular service category registry for BriefReady.

Adding a new professional category is as simple as appending an entry to
CATEGORIES with its component blueprint and optional sample client request.
"""

from typing import Dict, List, Any

CATEGORIES: List[Dict[str, Any]] = [
    {
        "id": "website",
        "name": "Website Designing / Development",
        "short_name": "Website Design",
        "icon": "globe",
        "accent": "#38bdf8",
        "workspace_type": "website",
        "description": "Interactive browser mockup covering layout, hero, navigation, auth, payments, products, and responsiveness.",
        "components": [
            {"id": "header", "name": "Header & Branding", "group": "Layout", "importance": "Defines brand identity, logo placement, and top-level trust cues."},
            {"id": "navigation", "name": "Navigation Menu", "group": "Layout", "importance": "Determines site structure, page count, and how users move through flows."},
            {"id": "hero", "name": "Hero Section", "group": "Above the Fold", "importance": "Sets the value proposition, headline copy, visual style, and primary call-to-action."},
            {"id": "design_direction", "name": "Design Direction & Theme", "group": "Visual", "importance": "Aligns typography, colour palette, mood, and reference sites before design starts."},
            {"id": "homepage", "name": "Homepage Content", "group": "Content", "importance": "Clarifies which sections, storytelling blocks, and media assets appear on launch."},
            {"id": "about", "name": "About Section", "group": "Content", "importance": "Establishes company story, team info, credentials, and tone of voice."},
            {"id": "products", "name": "Product / Catalog Section", "group": "Commerce", "importance": "Defines product count, variants, filters, inventory, and pricing display."},
            {"id": "login", "name": "User Login & Accounts", "group": "Functionality", "importance": "Affects auth security, user roles, dashboards, and order history scope."},
            {"id": "payment", "name": "Payment Gateway", "group": "Commerce", "importance": "Determines gateway fees, currencies, taxes, subscriptions, and checkout compliance."},
            {"id": "contact", "name": "Contact & Lead Form", "group": "Conversion", "importance": "Specifies form fields, email routing, CRM integration, and anti-spam needs."},
            {"id": "footer", "name": "Footer & Legal", "group": "Layout", "importance": "Covers sitemap links, privacy policy, terms, newsletter, and social profiles."},
            {"id": "responsive", "name": "Responsive & Mobile Layout", "group": "Technical", "importance": "Ensures mobile/tablet breakpoints, performance targets, and accessibility rules."}
        ],
        "sample_request": (
            "Hi team, we need a modern e-commerce website for our organic skincare brand 'Verdant Glow'. "
            "We have around 25 products across cleansers, serums, and moisturizers and want a clean homepage with a strong hero banner showcasing our bestseller serum. "
            "Please include a top navigation bar with Shop, About Us, and Contact pages. "
            "On the About page we want to share our founder story and sustainability certifications. "
            "Customers should be able to reach us through a contact form. "
            "The site needs to look great on mobile phones as most of our traffic is from Instagram. "
            "Launch target is in 8 weeks."
        )
    },
    {
        "id": "house",
        "name": "House Designing",
        "short_name": "Architecture",
        "icon": "home",
        "accent": "#818cf8",
        "workspace_type": "house3d",
        "description": "Interactive 3D architectural house model with clickable floors, rooms, roof, facade, openings, and parking.",
        "components": [
            {"id": "floors", "name": "Floors & Structural Levels", "group": "Structure", "importance": "Governs foundation load, stair placement, total square footage, and municipal approvals."},
            {"id": "bedrooms", "name": "Bedrooms", "group": "Private Spaces", "importance": "Defines room count, sizes, master suite features, and wardrobe space."},
            {"id": "living_room", "name": "Living Room", "group": "Common Spaces", "importance": "Shapes open-plan flow, natural light exposure, ceiling height, and entertaining capacity."},
            {"id": "kitchen", "name": "Kitchen & Dining", "group": "Utility Spaces", "importance": "Controls plumbing lines, ventilation, island layout, and appliance clearances."},
            {"id": "bathrooms", "name": "Bathrooms", "group": "Utility Spaces", "importance": "Major cost driver affecting waterproofing, plumbing stacks, and fixture schedules."},
            {"id": "roof", "name": "Roof Design", "group": "Exterior", "importance": "Impacts drainage, solar readiness, thermal insulation, and architectural character."},
            {"id": "exterior", "name": "Exterior Facade & Plot", "group": "Exterior", "importance": "Determines cladding materials, setbacks, landscaping, and local zoning compliance."},
            {"id": "windows_doors", "name": "Windows & Doors", "group": "Envelope", "importance": "Drives daylighting, cross-ventilation, security, acoustic rating, and energy costs."},
            {"id": "parking", "name": "Parking & Garage", "group": "Site", "importance": "Defines driveway clearance, covered vs open bay, EV charging, and entry security."}
        ],
        "sample_request": (
            "Hello, I want to design a two-storey family house on a 40x60 ft plot. "
            "We need 4 bedrooms (one master bedroom upstairs with a walk-in closet and one guest bedroom on the ground floor). "
            "The living room should feel spacious and bright with big windows looking out to a small front lawn. "
            "We want a modern kitchen, maybe with an island if it fits. "
            "Covered parking for 2 cars is required. "
            "Style-wise we prefer something contemporary with a clean flat-ish look."
        )
    },
    {
        "id": "interior",
        "name": "Interior Designing",
        "short_name": "Interior Design",
        "icon": "sofa",
        "accent": "#c084fc",
        "workspace_type": "interior3d",
        "description": "Interactive 3D room model featuring clickable furniture, lighting, flooring, walls, windows, decor, and palette.",
        "components": [
            {"id": "furniture", "name": "Furniture & Layout", "group": "Spatial", "importance": "Dictates circulation paths, seating capacity, bespoke carpentry, and lead times."},
            {"id": "lighting", "name": "Lighting Plan", "group": "Ambience", "importance": "Combines ambient, task, and accent lighting with wiring and dimming specs."},
            {"id": "flooring", "name": "Flooring & Rugs", "group": "Surfaces", "importance": "Determines durability, acoustics, maintenance, and subfloor preparation."},
            {"id": "walls", "name": "Wall Design & Finishes", "group": "Surfaces", "importance": "Covers paint, panelling, textured plaster, wallpaper, and TV/feature wall millwork."},
            {"id": "windows", "name": "Window Treatments", "group": "Envelope", "importance": "Affects privacy, glare control, thermal efficiency, and drapery motorization."},
            {"id": "decorations", "name": "Decorations & Art", "group": "Styling", "importance": "Completes the visual narrative through curated objects, plants, and focal art."},
            {"id": "color_scheme", "name": "Colour Scheme & Palette", "group": "Visual", "importance": "Ensures material harmony across fabrics, timber tones, metals, and paint finishes."}
        ],
        "sample_request": (
            "We're renovating our main apartment living room (approx. 18x14 ft). "
            "We want a cozy warm minimalist vibe with a neutral palette — beige, cream, and light oak wood accents. "
            "Keep seating comfortable for 6 people using an L-shaped sofa and an accent armchair. "
            "We'd love warm layered lighting for movie nights. "
            "We haven't picked curtains or wall art yet, and we want a durable floor since we have a golden retriever."
        )
    },
    {
        "id": "graphic",
        "name": "Graphic Designing",
        "short_name": "Graphic Design",
        "icon": "palette",
        "accent": "#f472b6",
        "workspace_type": "graphic",
        "description": "Interactive design artboard with clickable layers for typography, imagery, colours, dimensions, logo, and output format.",
        "components": [
            {"id": "logo", "name": "Logo & Brand Mark", "group": "Identity", "importance": "Anchors visual recognition and determines whether vector source files exist."},
            {"id": "typography", "name": "Typography", "group": "Hierarchy", "importance": "Sets readability, brand personality, and font licensing requirements."},
            {"id": "colors", "name": "Colour Palette", "group": "Visual", "importance": "Requires exact HEX/RGB/CMYK/Pantone values for consistent print and digital reproduction."},
            {"id": "images", "name": "Imagery & Illustrations", "group": "Assets", "importance": "Clarifies whether client provides photography, stock licensing, or custom illustrations."},
            {"id": "dimensions", "name": "Dimensions & Bleed", "group": "Production", "importance": "Prevents costly reprints or cropping across poster, social, and billboard formats."},
            {"id": "output_format", "name": "Output Formats & Delivery", "group": "Production", "importance": "Specifies editable source files (AI/PSD/FIG), print-ready PDF, SVG, or web exports."}
        ],
        "sample_request": (
            "Hey! We are launching our annual coffee roasting festival 'BrewCraft 2027' and need a bold, eye-catching event poster and Instagram carousel graphics. "
            "Please include our existing BrewCraft SVG logo at the top. "
            "Use warm earthy colours like espresso brown and burnt orange. "
            "We'll send over some event photos later this week, maybe a few illustrations too. "
            "Headline should say 'Taste the Craft — May 14–16'."
        )
    },
    {
        "id": "software",
        "name": "Software Development",
        "short_name": "Software Dev",
        "icon": "cpu",
        "accent": "#2dd4bf",
        "workspace_type": "software",
        "description": "Interactive system architecture blueprint with clickable auth, database, API, dashboard, security, and deployment modules.",
        "components": [
            {"id": "authentication", "name": "Authentication & Roles", "group": "Access", "importance": "Shapes session handling, SSO/OAuth, MFA, and role-based permissions architecture."},
            {"id": "database", "name": "Database & Data Model", "group": "Backend", "importance": "Controls schema design, migration strategy, backups, retention, and scaling limits."},
            {"id": "apis", "name": "APIs & Integrations", "group": "Backend", "importance": "Defines REST/GraphQL endpoints, third-party webhooks, rate limits, and sync reliability."},
            {"id": "dashboard", "name": "Dashboard & Core UI", "group": "Frontend", "importance": "Specifies primary workflows, charts, filters, exports, and real-time updates."},
            {"id": "security", "name": "Security & Compliance", "group": "Operations", "importance": "Determines encryption, audit logs, GDPR/SOC2 obligations, and vulnerability testing."},
            {"id": "deployment", "name": "Deployment & Hosting", "group": "Infrastructure", "importance": "Sets cloud provider, CI/CD pipelines, monitoring, SLA targets, and monthly infra cost."}
        ],
        "sample_request": (
            "We need a cloud SaaS inventory and shipment tracker for our 3 regional warehouses. "
            "Staff should log in with email/password and admins should manage user access. "
            "The main dashboard needs live stock levels, low-inventory alerts, and a quick search bar. "
            "We use Shopify right now and want orders to sync into the app somehow. "
            "Please deploy it reliably on the cloud."
        )
    },
    {
        "id": "construction",
        "name": "Construction Planning",
        "short_name": "Construction",
        "icon": "hardhat",
        "accent": "#fb923c",
        "workspace_type": "construction",
        "description": "Interactive engineering site plan with clickable foundation, structure, MEP, materials, permits, safety, and timeline layers.",
        "components": [
            {"id": "foundation", "name": "Site Prep & Foundation", "group": "Substructure", "importance": "Depends on soil testing, excavation depth, groundwater level, and structural loading."},
            {"id": "structure", "name": "Superstructure & Framing", "group": "Core", "importance": "Determines steel/concrete quantities, engineering stamps, and crane logistics."},
            {"id": "mep", "name": "MEP Systems (Plumbing/HVAC/Electrical)", "group": "Systems", "importance": "Requires coordinated routing to avoid clashes and rework during finishing."},
            {"id": "materials", "name": "Materials & Specifications", "group": "Procurement", "importance": "Locks unit pricing, grade quality, supplier lead times, and substitution policies."},
            {"id": "permits", "name": "Permits & Approvals", "group": "Compliance", "importance": "Unresolved permits can freeze excavation or stop inspections for months."},
            {"id": "safety", "name": "Site Safety & Logistics", "group": "Operations", "importance": "Defines scaffolding, perimeter fencing, waste disposal, and worker safety compliance."},
            {"id": "timeline", "name": "Project Timeline & Milestones", "group": "Schedule", "importance": "Establishes phasing, critical path, handover dates, and delay penalties."},
            {"id": "budget", "name": "Budget & Payment Schedule", "group": "Commercial", "importance": "Clarifies fixed-price vs cost-plus structure, contingency, and stage invoicing."}
        ],
        "sample_request": (
            "Looking for a construction plan and cost estimate for a 6,500 sq ft single-storey commercial warehouse shell with a small office mezzanine. "
            "We want steel frame construction with insulated metal wall panels and a polished concrete slab suitable for forklifts. "
            "Site is already cleared and flat in Austin, TX. "
            "We'd like to break ground around March next year."
        )
    },
    {
        "id": "event",
        "name": "Event Planning",
        "short_name": "Event Planning",
        "icon": "sparkles",
        "accent": "#fbbf24",
        "workspace_type": "event",
        "description": "Interactive venue floorplan with clickable stage, seating, catering, audio/visual, lighting, check-in, schedule, and budget.",
        "components": [
            {"id": "stage", "name": "Stage & Program Area", "group": "Venue", "importance": "Defines backdrop branding, podium/green room, performer space, and sightlines."},
            {"id": "seating", "name": "Seating & Capacity", "group": "Venue", "importance": "Controls fire-code compliance, table style (banquet/theater), and VIP layout."},
            {"id": "catering", "name": "Catering & Beverage", "group": "Hospitality", "importance": "Covers menu format, dietary restrictions, bar service, staffing, and rentals."},
            {"id": "av", "name": "Audio / Visual & Tech", "group": "Production", "importance": "Ensures microphones, LED walls, live streaming, and rehearsal support."},
            {"id": "lighting", "name": "Lighting & Decor", "group": "Ambience", "importance": "Creates event mood, floral centerpieces, signage, and photo booth moments."},
            {"id": "checkin", "name": "Registration & Check-In", "group": "Operations", "importance": "Prevents entrance bottlenecks with badges, QR scanning, and signage."},
            {"id": "schedule", "name": "Date, Run-of-Show & Timing", "group": "Planning", "importance": "Coordinates venue load-in, vendor arrival, keynote slots, and teardown."},
            {"id": "budget", "name": "Budget & Vendor Ownership", "group": "Commercial", "importance": "Aligns total spend cap, contingency reserve, and direct-contracted vendors."}
        ],
        "sample_request": (
            "We're planning our annual tech leadership summit for roughly 220 guests on October 18. "
            "We'll need a main stage for 4 keynote speakers and a panel discussion, plus banquet-style round table seating. "
            "Please plan for lunch and coffee breaks throughout the day — some guests will need vegetarian/vegan options. "
            "Let's make the stage look futuristic with cool blue lighting. "
            "We're still finalizing the exact venue contract and budget cap."
        )
    },
    {
        "id": "other",
        "name": "Other / Custom Work",
        "short_name": "Custom Work",
        "icon": "layers",
        "accent": "#60a5fa",
        "workspace_type": "custom",
        "description": "Flexible modular requirement matrix that dynamically adapts to consulting, marketing, video, legal, or any custom service.",
        "components": [
            {"id": "scope", "name": "Core Scope & Deliverables", "group": "Foundation", "importance": "Defines exactly what artifacts, outcomes, and quantities are included."},
            {"id": "objectives", "name": "Goals & Success Criteria", "group": "Foundation", "importance": "Aligns how both sides measure whether the engagement succeeded."},
            {"id": "audience", "name": "Target Audience / Stakeholders", "group": "Context", "importance": "Guides tone, depth, approval chain, and final presentation format."},
            {"id": "inputs", "name": "Client Inputs & Assets", "group": "Dependencies", "importance": "Prevents blockers from missing source data, access credentials, or brand kits."},
            {"id": "constraints", "name": "Constraints & Standards", "group": "Governance", "importance": "Captures legal, regulatory, technical, or formatting limitations."},
            {"id": "timeline", "name": "Timeline & Revisions", "group": "Schedule", "importance": "Prevents scope creep by capping revision rounds and setting milestone dates."},
            {"id": "budget", "name": "Budget & Commercial Terms", "group": "Commercial", "importance": "Confirms fee structure, invoicing schedule, and out-of-scope change process."}
        ],
        "sample_request": (
            "Hi! We're looking to hire someone to produce a 90-second animated explainer video for our B2B solar analytics platform. "
            "Our goal is to put it on our homepage and use it in sales decks for commercial real estate directors. "
            "We have a rough script draft ready and our brand guidelines PDF. "
            "Would love to get it done before our trade show next month."
        )
    }
]

CATEGORIES_BY_ID: Dict[str, Dict[str, Any]] = {c["id"]: c for c in CATEGORIES}


def get_all_categories() -> List[Dict[str, Any]]:
    return CATEGORIES


def get_category(category_id: str) -> Dict[str, Any]:
    if category_id in CATEGORIES_BY_ID:
        return CATEGORIES_BY_ID[category_id]
    return CATEGORIES_BY_ID["other"]
