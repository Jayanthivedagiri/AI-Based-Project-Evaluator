import os
from pypdf import PdfReader
from typing import Dict, Any, List
import logging

logger = logging.getLogger("uvicorn.error")

def extract_text_from_pdf(file_path: str) -> Dict[str, Any]:
    """
    Extracts text, sections, and metadata from a PDF file using pypdf.
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"PDF file not found at {file_path}")

    try:
        reader = PdfReader(file_path)
        total_pages = len(reader.pages)
        pages_content = []
        full_text_list = []
        headings = []

        for idx, page in enumerate(reader.pages):
            page_text = page.extract_text() or ""
            pages_content.append({
                "page_number": idx + 1,
                "text": page_text
            })
            full_text_list.append(page_text)

            # Simple heuristic heading extraction
            lines = page_text.splitlines()
            for line in lines[:5]:
                trimmed = line.strip()
                if len(trimmed) > 3 and len(trimmed) < 70 and trimmed.isupper():
                    headings.append(trimmed)

        full_text = "\n\n".join(full_text_list).strip()

        return {
            "success": True,
            "total_pages": total_pages,
            "full_text": full_text,
            "pages": pages_content,
            "detected_headings": list(dict.fromkeys(headings))[:15],
            "char_count": len(full_text)
        }
    except Exception as e:
        logger.error(f"Error extracting PDF text from {file_path}: {e}")
        return {
            "success": False,
            "error": str(e),
            "full_text": "",
            "pages": []
        }
