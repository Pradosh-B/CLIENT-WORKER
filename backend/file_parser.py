"""Extracts raw text from uploaded TXT, PDF, and DOCX client briefs."""

from io import BytesIO
from pathlib import Path
from typing import Tuple


ALLOWED_EXTENSIONS = {".txt", ".pdf", ".docx"}


def extract_text_from_upload(filename: str, content: bytes) -> Tuple[str, str]:
    """Return (extracted_text, file_type) without mutating client phrasing."""
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file type '{ext or 'unknown'}'. Please upload a TXT, PDF, or DOCX file."
        )

    if ext == ".txt":
        for encoding in ("utf-8-sig", "utf-8", "latin-1"):
            try:
                text = content.decode(encoding).strip()
                break
            except UnicodeDecodeError:
                continue
        else:
            text = content.decode("utf-8", errors="replace").strip()
        if not text:
            raise ValueError("The uploaded TXT file is empty.")
        return text, "TXT"

    if ext == ".pdf":
        try:
            from pypdf import PdfReader
        except ImportError as exc:
            raise RuntimeError("PDF support requires 'pypdf'. Install requirements.txt.") from exc

        reader = PdfReader(BytesIO(content))
        pages = []
        for idx, page in enumerate(reader.pages):
            page_text = (page.extract_text() or "").strip()
            if page_text:
                pages.append(page_text)
        text = "\n\n".join(pages).strip()
        if not text:
            raise ValueError("No readable text could be extracted from this PDF (it may be scanned images).")
        return text, "PDF"

    if ext == ".docx":
        try:
            from docx import Document
        except ImportError as exc:
            raise RuntimeError("DOCX support requires 'python-docx'. Install requirements.txt.") from exc

        doc = Document(BytesIO(content))
        parts = []
        for para in doc.paragraphs:
            p = para.text.strip()
            if p:
                parts.append(p)
        for table in doc.tables:
            for row in table.rows:
                cells = [c.text.strip() for c in row.cells if c.text.strip()]
                if cells:
                    parts.append(" | ".join(cells))
        text = "\n\n".join(parts).strip()
        if not text:
            raise ValueError("The uploaded DOCX document contains no readable text.")
        return text, "DOCX"

    raise ValueError("Unsupported file type.")
