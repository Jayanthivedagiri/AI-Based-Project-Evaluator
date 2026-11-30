import os
from pptx import Presentation
from typing import Dict, Any, List
import logging

logger = logging.getLogger("uvicorn.error")

def extract_text_from_ppt(file_path: str) -> Dict[str, Any]:
    """
    Extracts text, slide titles, and bullet items from a PPT/PPTX file using python-pptx.
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"PPT file not found at {file_path}")

    try:
        prs = Presentation(file_path)
        slides_content = []
        full_text_list = []
        slide_titles = []

        for idx, slide in enumerate(prs.slides):
            slide_text_blocks = []
            slide_title = ""

            # Check if slide has title shape
            if slide.shapes.title and slide.shapes.title.text:
                slide_title = slide.shapes.title.text.strip()
                slide_titles.append(slide_title)

            for shape in slide.shapes:
                if shape.has_text_frame:
                    for paragraph in shape.text_frame.paragraphs:
                        text = paragraph.text.strip()
                        if text:
                            slide_text_blocks.append(text)

            combined_slide_text = "\n".join(slide_text_blocks)
            slides_content.append({
                "slide_number": idx + 1,
                "title": slide_title,
                "text": combined_slide_text
            })
            if combined_slide_text:
                full_text_list.append(f"--- Slide {idx + 1}: {slide_title} ---\n{combined_slide_text}")

        full_text = "\n\n".join(full_text_list).strip()

        return {
            "success": True,
            "total_slides": len(prs.slides),
            "full_text": full_text,
            "slides": slides_content,
            "slide_titles": slide_titles,
            "char_count": len(full_text)
        }
    except Exception as e:
        logger.error(f"Error extracting PPT text from {file_path}: {e}")
        return {
            "success": False,
            "error": str(e),
            "full_text": "",
            "slides": []
        }
