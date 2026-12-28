"""Thread-safe local JSON storage for BRIRE projects."""

import json
import threading
import uuid
from pathlib import Path
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from config import PROJECTS_FILE

_lock = threading.Lock()


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _load_all() -> List[Dict[str, Any]]:
    if not PROJECTS_FILE.exists():
        bundled_projects = Path(__file__).resolve().parent.parent / "data" / "projects.json"
        if bundled_projects.exists():
            try:
                data = json.loads(bundled_projects.read_text(encoding="utf-8"))
                return data if isinstance(data, list) else []
            except (json.JSONDecodeError, OSError):
                return []
        return []
    try:
        data = json.loads(PROJECTS_FILE.read_text(encoding="utf-8"))
        return data if isinstance(data, list) else []
    except (json.JSONDecodeError, OSError):
        return []


def _save_all(projects: List[Dict[str, Any]]) -> None:
    PROJECTS_FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp = PROJECTS_FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(projects, indent=2, ensure_ascii=False), encoding="utf-8")
    tmp.replace(PROJECTS_FILE)


def compute_summary(requirements: List[Dict[str, Any]]) -> Dict[str, Any]:
    total = len(requirements)
    confirmed = sum(1 for r in requirements if r.get("status") == "confirmed")
    unclear = sum(1 for r in requirements if r.get("status") == "unclear")
    missing = sum(1 for r in requirements if r.get("status") == "missing")
    pct = round((confirmed / total) * 100) if total else 0
    return {
        "total": total,
        "confirmed": confirmed,
        "unclear": unclear,
        "missing": missing,
        "completeness_percent": pct,
    }


def list_projects() -> List[Dict[str, Any]]:
    with _lock:
        projects = _load_all()
        projects.sort(key=lambda p: p.get("updated_at", ""), reverse=True)
        return projects


def get_project(project_id: str) -> Optional[Dict[str, Any]]:
    with _lock:
        for p in _load_all():
            if p.get("id") == project_id:
                return p
    return None


def create_project(payload: Dict[str, Any]) -> Dict[str, Any]:
    now = _utc_now()
    project = {
        "id": f"proj_{uuid.uuid4().hex[:10]}",
        "title": payload["title"],
        "client_name": payload.get("client_name", "").strip(),
        "category_id": payload["category_id"],
        "category_name": payload["category_name"],
        "workspace_type": payload["workspace_type"],
        "original_request": payload["original_request"],
        "source_file_type": payload.get("source_file_type", "PASTE"),
        "source_file_name": payload.get("source_file_name", ""),
        "analysis_mode": payload.get("analysis_mode", "demo"),
        "analysis_model": payload.get("analysis_model", ""),
        "analysis_note": payload.get("analysis_note", ""),
        "project_overview": payload.get("project_overview", ""),
        "deadlines_constraints": payload.get("deadlines_constraints", ""),
        "responsibilities": payload.get("responsibilities", ""),
        "requirements": payload.get("requirements", []),
        "clarifications": payload.get("clarifications", []),
        "brief_overrides": payload.get("brief_overrides", {}),
        "summary": compute_summary(payload.get("requirements", [])),
        "created_at": now,
        "updated_at": now,
    }
    with _lock:
        projects = _load_all()
        projects.insert(0, project)
        _save_all(projects)
    return project


def update_project(project_id: str, updater) -> Optional[Dict[str, Any]]:
    with _lock:
        projects = _load_all()
        for idx, proj in enumerate(projects):
            if proj.get("id") == project_id:
                updated = updater(proj)
                updated["summary"] = compute_summary(updated.get("requirements", []))
                updated["updated_at"] = _utc_now()
                projects[idx] = updated
                _save_all(projects)
                return updated
    return None


def delete_project(project_id: str) -> bool:
    with _lock:
        projects = _load_all()
        new_list = [p for p in projects if p.get("id") != project_id]
        if len(new_list) == len(projects):
            return False
        _save_all(new_list)
        return True
