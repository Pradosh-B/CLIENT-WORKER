"""BRIRE — Universal AI Requirement Verification Platform (Flask Server)."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path

from flask import Flask, jsonify, render_template, request, send_file
from flask_cors import CORS

from config import MAX_UPLOAD_MB, PORT
from backend.brief_generator import generate_brief_pdf
from backend.categories import get_all_categories, get_category
from backend.file_parser import extract_text_from_upload
from backend.gemini_engine import analyze_with_gemini, get_engine_status
from backend.storage import (
    create_project,
    delete_project,
    get_project,
    list_projects,
    update_project,
)

app = Flask(__name__, static_folder="static", template_folder="templates")
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_MB * 1024 * 1024
CORS(app, resources={r"/api/*": {"origins": "*"}})


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/health", methods=["GET"])
def api_health():
    return jsonify({"ok": True, "engine": get_engine_status()})


@app.route("/api/categories", methods=["GET"])
def api_categories():
    return jsonify({"categories": get_all_categories()})


@app.route("/api/upload", methods=["POST"])
def api_upload():
    if "file" not in request.files:
        return jsonify({"error": "No file uploaded."}), 400
    f = request.files["file"]
    if not f or not f.filename:
        return jsonify({"error": "Empty filename."}), 400
    try:
        data = f.read()
        text, file_type = extract_text_from_upload(f.filename, data)
        return jsonify({
            "ok": True,
            "filename": Path(f.filename).name,
            "file_type": file_type,
            "text": text,
            "char_count": len(text),
        })
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Failed to parse document: {exc}"}), 500


@app.route("/api/projects", methods=["GET"])
def api_list_projects():
    projects = list_projects()
    compact = [
        {
            "id": p["id"],
            "title": p["title"],
            "client_name": p.get("client_name", ""),
            "category_id": p["category_id"],
            "category_name": p["category_name"],
            "workspace_type": p["workspace_type"],
            "analysis_mode": p.get("analysis_mode", "demo"),
            "summary": p.get("summary", {}),
            "updated_at": p.get("updated_at", ""),
            "created_at": p.get("created_at", ""),
        }
        for p in projects
    ]
    return jsonify({"projects": compact})


@app.route("/api/projects/<project_id>", methods=["GET"])
def api_get_project(project_id: str):
    proj = get_project(project_id)
    if not proj:
        return jsonify({"error": "Project not found."}), 404
    return jsonify({"project": proj})


@app.route("/api/analyze", methods=["POST"])
def api_analyze():
    payload = request.get_json(silent=True) or {}
    category_id = str(payload.get("category_id") or "").strip()
    original_request = str(payload.get("original_request") or "").strip()
    title = str(payload.get("title") or "").strip()
    client_name = str(payload.get("client_name") or "").strip()
    source_file_type = str(payload.get("source_file_type") or "PASTE").strip()
    source_file_name = str(payload.get("source_file_name") or "").strip()

    if not category_id:
        return jsonify({"error": "Please select a professional service category."}), 400
    if len(original_request) < 12:
        return jsonify({"error": "Please enter or upload a meaningful client request (at least 12 characters)."}), 400

    category = get_category(category_id)
    if not title:
        title = f"{client_name + ' — ' if client_name else ''}{category['short_name']} Brief"

    analysis, mode, model_used, note = analyze_with_gemini(category["id"], original_request)

    project = create_project({
        "title": title,
        "client_name": client_name,
        "category_id": category["id"],
        "category_name": category["name"],
        "workspace_type": category["workspace_type"],
        "original_request": original_request,  # NEVER modified
        "source_file_type": source_file_type,
        "source_file_name": source_file_name,
        "analysis_mode": mode,
        "analysis_model": model_used,
        "analysis_note": note,
        "project_overview": analysis["project_overview"],
        "deadlines_constraints": analysis["deadlines_constraints"],
        "responsibilities": analysis["responsibilities"],
        "requirements": analysis["requirements"],
    })
    return jsonify({"ok": True, "project": project})


@app.route("/api/projects/<project_id>/reanalyze", methods=["POST"])
def api_reanalyze(project_id: str):
    existing = get_project(project_id)
    if not existing:
        return jsonify({"error": "Project not found."}), 404
    analysis, mode, model_used, note = analyze_with_gemini(
        existing["category_id"], existing["original_request"]
    )

    def _apply(p):
        p["analysis_mode"] = mode
        p["analysis_model"] = model_used
        p["analysis_note"] = note
        p["project_overview"] = analysis["project_overview"]
        p["deadlines_constraints"] = analysis["deadlines_constraints"]
        p["responsibilities"] = analysis["responsibilities"]
        p["requirements"] = analysis["requirements"]
        return p

    updated = update_project(project_id, _apply)
    return jsonify({"ok": True, "project": updated})


@app.route("/api/projects/<project_id>/clarifications", methods=["POST"])
def api_add_clarification(project_id: str):
    payload = request.get_json(silent=True) or {}
    requirement_id = str(payload.get("requirement_id") or "").strip()
    component_id = str(payload.get("component_id") or "").strip()
    response_text = str(payload.get("response") or "").strip()
    new_status = str(payload.get("new_status") or "").lower().strip()

    if not response_text:
        return jsonify({"error": "Please enter the client's clarification response."}), 400
    if new_status not in ("confirmed", "unclear", "missing"):
        return jsonify({"error": "Invalid requirement status."}), 400

    found = {"ok": False}

    def _apply(p):
        target = None
        for r in p.get("requirements", []):
            if (requirement_id and r.get("requirement_id") == requirement_id) or (
                component_id and r.get("component_id") == component_id
            ):
                target = r
                break
        if not target:
            return p

        found["ok"] = True
        prev_status = target["status"]
        target["status"] = new_status
        if new_status == "confirmed":
            target["missing_information"] = "Clarified by client — see clarification history."
            target["ai_interpretation"] = (
                f"{target.get('ai_interpretation', '').split(' | Updated:')[0]} | Updated: Client clarified — \"{response_text}\""
            ).strip(" |")
        elif new_status == "unclear":
            target["missing_information"] = (
                f"Follow-up received, still requires further detail: \"{response_text}\""
            )

        entry = {
            "id": f"clr_{uuid.uuid4().hex[:8]}",
            "requirement_id": target["requirement_id"],
            "component_id": target["component_id"],
            "component_name": target["component_name"],
            "response": response_text,
            "previous_status": prev_status,
            "new_status": new_status,
            "recorded_at": datetime.now(timezone.utc).isoformat(),
        }
        p.setdefault("clarifications", []).insert(0, entry)
        return p

    updated = update_project(project_id, _apply)
    if not updated:
        return jsonify({"error": "Project not found."}), 404
    if not found["ok"]:
        return jsonify({"error": "Requirement component not found."}), 404
    return jsonify({"ok": True, "project": updated})


@app.route("/api/projects/<project_id>/requirements/<component_id>/status", methods=["PATCH"])
def api_update_status(project_id: str, component_id: str):
    payload = request.get_json(silent=True) or {}
    new_status = str(payload.get("status") or "").lower().strip()
    if new_status not in ("confirmed", "unclear", "missing"):
        return jsonify({"error": "Status must be confirmed, unclear, or missing."}), 400

    found = {"ok": False}

    def _apply(p):
        for r in p.get("requirements", []):
            if r.get("component_id") == component_id or r.get("requirement_id") == component_id:
                found["ok"] = True
                r["status"] = new_status
                break
        return p

    updated = update_project(project_id, _apply)
    if not updated:
        return jsonify({"error": "Project not found."}), 404
    if not found["ok"]:
        return jsonify({"error": "Component not found."}), 404
    return jsonify({"ok": True, "project": updated})


@app.route("/api/projects/<project_id>/brief", methods=["PUT"])
def api_save_brief(project_id: str):
    payload = request.get_json(silent=True) or {}
    allowed_keys = {
        "project_overview",
        "deliverables",
        "questions",
        "deadlines_constraints",
        "responsibilities",
        "notes",
    }
    clean = {k: str(v) for k, v in payload.items() if k in allowed_keys}

    def _apply(p):
        overrides = p.setdefault("brief_overrides", {})
        overrides.update(clean)
        if "title" in payload and str(payload["title"]).strip():
            p["title"] = str(payload["title"]).strip()
        return p

    updated = update_project(project_id, _apply)
    if not updated:
        return jsonify({"error": "Project not found."}), 404
    return jsonify({"ok": True, "project": updated})


@app.route("/api/projects/<project_id>/export-pdf", methods=["GET"])
def api_export_pdf(project_id: str):
    proj = get_project(project_id)
    if not proj:
        return jsonify({"error": "Project not found."}), 404
    pdf_bytes = generate_brief_pdf(proj)
    safe_name = "".join(c if c.isalnum() or c in "-_ " else "" for c in proj["title"]).strip().replace(" ", "_") or "BRIRE"
    return send_file(
        BytesIO(pdf_bytes),
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"{safe_name}_Project_Brief.pdf",
    )


@app.route("/api/projects/<project_id>", methods=["DELETE"])
def api_delete_project(project_id: str):
    ok = delete_project(project_id)
    if not ok:
        return jsonify({"error": "Project not found."}), 404
    return jsonify({"ok": True})


@app.errorhandler(413)
def too_large(_e):
    return jsonify({"error": f"Uploaded file exceeds the {MAX_UPLOAD_MB} MB limit."}), 413


@app.errorhandler(500)
def internal_error(error):
    app.logger.exception("Unhandled server error: %s", error)
    return jsonify({"error": "The analysis service encountered an internal error. Please try again."}), 500


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=PORT, debug=False)
