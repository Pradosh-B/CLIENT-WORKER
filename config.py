import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-helium").strip() or "gemini-helium"
PORT = int(os.getenv("PORT", "5000"))
DATA_DIR = BASE_DIR / "data"
PROJECTS_FILE = DATA_DIR / "projects.json"
MAX_UPLOAD_MB = 15

DATA_DIR.mkdir(parents=True, exist_ok=True)
