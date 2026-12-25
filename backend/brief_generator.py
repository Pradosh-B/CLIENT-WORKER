"""PDF export generator for BriefReady Final Project Briefs using ReportLab."""

from io import BytesIO
from datetime import datetime, timezone
from typing import Any, Dict, List
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


def _safe(text: Any) -> str:
    return escape(str(text or "")).replace("\n", "<br/>")


def generate_brief_pdf(project: Dict[str, Any]) -> bytes:
    """Build a polished, structured PDF document from a project record."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"BriefReady - {project.get('title', 'Project Brief')}",
    )

    navy = colors.HexColor("#0f172a")
    slate = colors.HexColor("#334155")
    muted = colors.HexColor("#64748b")
    cyan = colors.HexColor("#0284c7")
    green = colors.HexColor("#059669")
    green_bg = colors.HexColor("#ecfdf5")
    amber = colors.HexColor("#b45309")
    amber_bg = colors.HexColor("#fffbeb")
    red = colors.HexColor("#b91c1c")
    red_bg = colors.HexColor("#fef2f2")
    light_bg = colors.HexColor("#f8fafc")
    border = colors.HexColor("#cbd5e1")

    base = getSampleStyleSheet()
    title_style = ParagraphStyle("BRTitle", parent=base["Heading1"], fontSize=22, textColor=navy, spaceAfter=4, fontName="Helvetica-Bold")
    subtitle_style = ParagraphStyle("BRSub", parent=base["Normal"], fontSize=10, textColor=muted, spaceAfter=10)
    h2_style = ParagraphStyle("BRH2", parent=base["Heading2"], fontSize=13, textColor=navy, spaceBefore=12, spaceAfter=6, fontName="Helvetica-Bold")
    body_style = ParagraphStyle("BRBody", parent=base["Normal"], fontSize=9.5, textColor=slate, leading=14, spaceAfter=4)
    small_style = ParagraphStyle("BRSmall", parent=base["Normal"], fontSize=8.5, textColor=muted, leading=12)

    reqs: List[Dict[str, Any]] = project.get("requirements", [])
    overrides: Dict[str, Any] = project.get("brief_overrides", {}) or {}
    summary = project.get("summary", {})

    confirmed = [r for r in reqs if r.get("status") == "confirmed"]
    unclear = [r for r in reqs if r.get("status") == "unclear"]
    missing = [r for r in reqs if r.get("status") == "missing"]

    story = []

    # Header banner
    header_data = [[
        Paragraph(f"<font color='#0284c7'><b>BRIEFREADY</b></font>  <font color='#64748b'>|  PROJECT BRIEF & REQUIREMENT AUDIT</font>", small_style),
        Paragraph(f"<font color='#64748b'>Generated {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}</font>", ParagraphStyle("RightSmall", parent=small_style, alignment=2)),
    ]]
    header_tbl = Table(header_data, colWidths=[115 * mm, 63 * mm])
    header_tbl.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
    story.append(header_tbl)
    story.append(HRFlowable(width="100%", thickness=1.5, color=cyan, spaceAfter=10))

    story.append(Paragraph(_safe(project.get("title", "Untitled Project")), title_style))
    client_part = f"Client: {_safe(project.get('client_name'))}  •  " if project.get("client_name") else ""
    mode_label = "Gemini AI Analysis" if project.get("analysis_mode") == "gemini" else "Demonstration Mode Analysis"
    story.append(Paragraph(f"{client_part}Category: {_safe(project.get('category_name'))}  •  Mode: {mode_label}", subtitle_style))

    # Summary KPI cards
    kpi_data = [[
        Paragraph(f"<font size='16' color='#0f172a'><b>{summary.get('total', len(reqs))}</b></font><br/><font size='8' color='#64748b'>TOTAL REQS</font>", body_style),
        Paragraph(f"<font size='16' color='#059669'><b>{summary.get('confirmed', len(confirmed))}</b></font><br/><font size='8' color='#059669'>CONFIRMED</font>", body_style),
        Paragraph(f"<font size='16' color='#b45309'><b>{summary.get('unclear', len(unclear))}</b></font><br/><font size='8' color='#b45309'>UNCLEAR</font>", body_style),
        Paragraph(f"<font size='16' color='#b91c1c'><b>{summary.get('missing', len(missing))}</b></font><br/><font size='8' color='#b91c1c'>MISSING</font>", body_style),
        Paragraph(f"<font size='16' color='#0284c7'><b>{summary.get('completeness_percent', 0)}%</b></font><br/><font size='8' color='#64748b'>BRIEF CLARITY*</font>", body_style),
    ]]
    kpi_tbl = Table(kpi_data, colWidths=[35.6 * mm] * 5)
    kpi_tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), light_bg),
        ("BOX", (0, 0), (-1, -1), 0.6, border),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, border),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.append(kpi_tbl)
    story.append(Paragraph("*Requirement completeness score reflects brief clarity before kickoff, not actual project completion.", ParagraphStyle("FootNote", parent=small_style, spaceBefore=3, spaceAfter=8)))

    # Overview
    story.append(Paragraph("1. Project Overview", h2_style))
    overview = overrides.get("project_overview") or project.get("project_overview") or "To be confirmed."
    story.append(Paragraph(_safe(overview), body_style))

    def _render_req_table(items: List[Dict[str, Any]], heading: str, label: str, fg, bg, empty_msg: str):
        story.append(Paragraph(heading, h2_style))
        if not items:
            story.append(Paragraph(empty_msg, small_style))
            return
        rows = [[
            Paragraph("<b>ID / Component</b>", small_style),
            Paragraph("<b>Status</b>", small_style),
            Paragraph("<b>Evidence & Clarification Details</b>", small_style),
        ]]
        for r in items:
            ev = f"<i>\"{r.get('original_statement')}\"</i>" if r.get("original_statement") else "<i>Not mentioned in original request.</i>"
            detail = f"<b>Interpretation:</b> {_safe(r.get('ai_interpretation'))}<br/><b>Client Evidence:</b> {ev}"
            if r.get("status") != "confirmed" and r.get("missing_information"):
                detail += f"<br/><b>To be confirmed:</b> {_safe(r.get('missing_information'))}"
            rows.append([
                Paragraph(f"<b>{_safe(r.get('requirement_id'))}</b><br/>{_safe(r.get('component_name'))}", small_style),
                Paragraph(f"<font color='{fg.hexval()}'><b>{label}</b></font>", small_style),
                Paragraph(detail, small_style),
            ])
        tbl = Table(rows, colWidths=[40 * mm, 24 * mm, 114 * mm], repeatRows=1)
        tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), light_bg),
            ("BACKGROUND", (1, 1), (1, -1), bg),
            ("GRID", (0, 0), (-1, -1), 0.5, border),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LEFTPADDING", (0, 0), (-1, -1), 6),
            ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ]))
        story.append(tbl)

    _render_req_table(confirmed, "2. Confirmed Requirements (Agreed Scope)", "CONFIRMED", green, green_bg, "No requirements are fully confirmed yet. Record clarifications before signing off.")
    _render_req_table(unclear, "3. Unclear Requirements (To Be Confirmed)", "UNCLEAR", amber, amber_bg, "No unclear requirements remaining.")
    _render_req_table(missing, "4. Missing Requirements (To Be Confirmed)", "MISSING", red, red_bg, "No missing requirements remaining.")

    # Deliverables Checklist
    story.append(Paragraph("5. Deliverables Checklist", h2_style))
    custom_deliverables = overrides.get("deliverables")
    if custom_deliverables:
        story.append(Paragraph(_safe(custom_deliverables), body_style))
    else:
        for r in reqs:
            tag = "[Confirmed]" if r["status"] == "confirmed" else "[To be confirmed]"
            story.append(Paragraph(f"☐  <b>{_safe(r.get('component_name'))}</b> — <font color='#64748b'>{tag}</font>", body_style))

    # Clarification questions
    story.append(Paragraph("6. Open Client Clarification Questions", h2_style))
    custom_questions = overrides.get("questions")
    if custom_questions:
        story.append(Paragraph(_safe(custom_questions), body_style))
    else:
        open_reqs = unclear + missing
        if not open_reqs:
            story.append(Paragraph("All identified requirements are confirmed. No open questions remain.", body_style))
        else:
            for i, r in enumerate(open_reqs, start=1):
                story.append(Paragraph(f"<b>{i}. [{_safe(r.get('component_name'))}]</b> {_safe(r.get('suggested_question'))}", body_style))

    # Deadlines & Responsibilities
    story.append(Paragraph("7. Deadlines & Constraints", h2_style))
    story.append(Paragraph(_safe(overrides.get("deadlines_constraints") or project.get("deadlines_constraints") or "To be confirmed."), body_style))

    story.append(Paragraph("8. Responsibilities", h2_style))
    story.append(Paragraph(_safe(overrides.get("responsibilities") or project.get("responsibilities") or "To be confirmed."), body_style))

    # Clarifications log
    clarifications = project.get("clarifications", [])
    if clarifications:
        story.append(Paragraph("9. Clarification History (Preserved Separately from Original Brief)", h2_style))
        for c in clarifications:
            story.append(Paragraph(
                f"<b>{_safe(c.get('component_name'))}</b> ({_safe(c.get('previous_status', '').upper())} → {_safe(c.get('new_status', '').upper())}) — "
                f"<font color='#64748b'>{_safe(c.get('recorded_at', '')[:16].replace('T', ' '))}</font><br/>"
                f"Client response: <i>\"{_safe(c.get('response'))}\"</i>",
                small_style
            ))
            story.append(Spacer(1, 3))

    # Original message appendix
    story.append(Spacer(1, 6))
    story.append(HRFlowable(width="100%", thickness=0.6, color=border, spaceAfter=6))
    story.append(Paragraph("Appendix: Original Unaltered Client Request", h2_style))
    story.append(Paragraph(_safe(project.get("original_request", "")), small_style))

    doc.build(story)
    return buffer.getvalue()
