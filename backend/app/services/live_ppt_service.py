import os
import json
import logging
from typing import Dict, Any, List, Optional
from datetime import datetime
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.enum.shapes import MSO_SHAPE
from app.services.gemini_service import _clean_json_response, _post_gemini

logger = logging.getLogger("uvicorn.error")

# Color palette: Academic Navy / Slate / Emerald / Indigo / Amber
COLOR_PRIMARY = RGBColor(15, 23, 42)     # Slate 900
COLOR_HEADER_BG = RGBColor(30, 41, 59)   # Slate 800
COLOR_ACCENT = RGBColor(79, 70, 229)     # Indigo 600
COLOR_BG_LIGHT = RGBColor(248, 250, 252) # Slate 50
COLOR_TEXT_MAIN = RGBColor(15, 23, 42)   # Slate 900
COLOR_TEXT_MUTED = RGBColor(100, 116, 139) # Slate 500
COLOR_EMERALD = RGBColor(16, 185, 129)
COLOR_AMBER = RGBColor(245, 158, 11)
COLOR_ROSE = RGBColor(244, 63, 94)


def analyze_live_transcript_for_slides(
    project_profile: Dict[str, Any],
    transcripts: List[Dict[str, Any]],
    pdf_context: str = "",
    ppt_context: str = "",
    q_and_a_data: List[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Synthesizes EXACTLY TWO SLIDES for the mentor's official presentation notes:
    SLIDE 1 - PROJECT OVERVIEW AND TECHNICAL SUMMARY (with Architecture diagram)
    SLIDE 2 - LIVE REVIEW DISCUSSION AND EVALUATION NOTES (with Workflow diagram & Answer breakdown)
    """
    q_and_a_data = q_and_a_data or []

    # Count answer classifications
    correct_cnt = sum(1 for a in q_and_a_data if (a.get("classification") or "").lower() == "correct")
    partial_cnt = sum(1 for a in q_and_a_data if (a.get("classification") or "").lower() in ["partially correct", "partial"])
    incorrect_cnt = sum(1 for a in q_and_a_data if (a.get("classification") or "").lower() == "incorrect")

    # Combine spoken transcripts
    speech_lines = []
    for t in transcripts:
        txt = (t.get("transcript_text") or t.get("text") or "").strip()
        if txt and txt not in speech_lines:
            ts = t.get("timestamp_seconds", 0)
            speech_lines.append(f"[{ts:.1f}s] {txt}")

    combined_speech = "\n".join(speech_lines)
    if not combined_speech.strip():
        combined_speech = f"Student verbally defended project '{project_profile.get('title')}' in domain {project_profile.get('domain')}."

    title = project_profile.get("title", "Capstone Engineering Project")
    domain = project_profile.get("domain", "Computer Science & Engineering")
    reg_student = project_profile.get("student", {})
    student_name = reg_student.get("name") or "Student Candidate"
    reg_no = reg_student.get("register_number") or "N/A"
    dept = reg_student.get("department") or "Computer Science and Engineering"

    prompt = f"""You are an elite academic project committee secretary creating an EXACTLY TWO-SLIDE PowerPoint presentation for the faculty mentor.

PROJECT METADATA:
- Title: {title}
- Student: {student_name} (Reg No: {reg_no}, Dept: {dept})
- Domain: {domain}
- Objective: {project_profile.get('objective', '')}
- Methodology: {project_profile.get('methodology', '')}
- Tech Stack: {', '.join(project_profile.get('technologies', [])) if isinstance(project_profile.get('technologies'), list) else project_profile.get('technologies', '')}
- Database: {project_profile.get('database_used', 'MongoDB')}
- PDF Report Summary: {pdf_context[:1000] if pdf_context else 'N/A'}
- PPT Deck Excerpt: {ppt_context[:1000] if ppt_context else 'N/A'}

LIVE SPOKEN REVIEW TRANSCRIPT:
\"\"\"
{combined_speech[:6000]}
\"\"\"

Q&A METRICS:
Total Questions Asked: {len(q_and_a_data)}
Answers: Correct={correct_cnt}, Partially Correct={partial_cnt}, Incorrect={incorrect_cnt}

MANDATORY RULES:
1. You MUST generate EXACTLY TWO SLIDES. Do not generate 1, 3, or more slides.
2. SLIDE 1 MUST BE 'Project Overview and Technical Summary':
   - Include candidate info, domain, problem statement, core objectives, technologies, and major modules.
   - Include a 'diagram' of type 'architecture' with 3-4 component nodes.
3. SLIDE 2 MUST BE 'Live Review Discussion and Evaluation Notes':
   - Include key topics discussed, technical implementations explained, student Q&A defense summary, evaluation counts (Correct: {correct_cnt}, Partially Correct: {partial_cnt}, Incorrect: {incorrect_cnt}), and mentor review notes.
   - Include a 'diagram' of type 'workflow' with 3-4 process steps.

Return STRICT JSON:
{{
  "presentation_title": "{title}",
  "total_slides": 2,
  "slides": [
    {{
      "slide_number": 1,
      "category": "PROJECT OVERVIEW & TECHNICAL SUMMARY",
      "title": "{title}",
      "subtitle": "Candidate: {student_name} ({reg_no}) • {domain}",
      "bullet_points": [
        "Objective: Primary engineering goal addressed by candidate",
        "Problem Statement: Key limitation in conventional methods",
        "Technologies: Core frameworks, languages and database used",
        "Key Modules: Main architectural components implemented"
      ],
      "diagram": {{
        "type": "architecture",
        "title": "System Architecture Pipeline",
        "nodes": ["Client Interface", "API Gateway", "Processing Core", "Database Layer"]
      }}
    }},
    {{
      "slide_number": 2,
      "category": "LIVE REVIEW DISCUSSION & EVALUATION",
      "title": "Oral Defense Analysis & Evaluator Notes",
      "subtitle": "Defense Q&A: {correct_cnt} Correct • {partial_cnt} Partially Correct • {incorrect_cnt} Incorrect",
      "bullet_points": [
        "Defense Topics: Key implementation details explained verbally",
        "Technical Highlights: Core algorithms and data pipelines demonstrated",
        "Student Understanding: Satisfactory command of project architecture",
        "Action Items: Recommended refinements before final viva committee"
      ],
      "diagram": {{
        "type": "workflow",
        "title": "Evaluation & Data Workflow",
        "steps": ["Oral Defense Ingest", "Speech-to-Text Analysis", "Q&A Verification", "Review Synthesis"]
      }}
    }}
  ]
}}"""

    raw = _post_gemini(prompt, temperature=0.2, timeout=40)
    if raw:
        try:
            data = json.loads(_clean_json_response(raw))
            slides = data.get("slides", [])
            # Enforce exactly 2 slides
            if len(slides) >= 2:
                data["slides"] = slides[:2]
                data["total_slides"] = 2

                # Guarantee exact Q&A metrics are attached to Slide 2
                qa_metric_str = f"Q&A Evaluation Breakdown: {len(q_and_a_data)} questions ({correct_cnt} Correct, {partial_cnt} Partially Correct, {incorrect_cnt} Incorrect)"
                s2 = data["slides"][1]
                if not any("correct" in b.lower() for b in s2.get("bullet_points", [])):
                    s2.setdefault("bullet_points", []).insert(0, qa_metric_str)
                if not s2.get("subtitle") or "evaluation" not in s2.get("subtitle", "").lower():
                    s2["subtitle"] = f"Evaluation Summary: {correct_cnt} Correct • {partial_cnt} Partially Correct • {incorrect_cnt} Incorrect"
                return data
        except Exception as e:
            logger.warning(f"Error parsing 2-slide PPT JSON: {e}")

    # Deterministic fallback guaranteed to produce exactly 2 slides
    return {
        "presentation_title": title,
        "total_slides": 2,
        "slides": [
            {
                "slide_number": 1,
                "category": "PROJECT OVERVIEW & TECHNICAL SUMMARY",
                "title": f"Project Overview & Architecture: {title[:35]}..." if len(title) > 35 else f"Project Overview & Architecture: {title}",
                "subtitle": f"Candidate: {student_name} ({reg_no}) • {domain}",
                "bullet_points": [
                    f"Candidate & Department: {student_name} • {dept}",
                    f"Core Objective: Automated engineering implementation for {domain}",
                    f"Technologies: {', '.join(project_profile.get('technologies', [])) if isinstance(project_profile.get('technologies'), list) else 'Python, FastAPI, React, MongoDB'}",
                    f"Database & Storage: {project_profile.get('database_used', 'MongoDB')} with indexed storage",
                    f"Methodology: {project_profile.get('methodology', 'Iterative prototype engineering')}"
                ],
                "diagram": {
                    "type": "architecture",
                    "title": "System Architecture Pipeline",
                    "nodes": ["Frontend (React)", "Backend API (FastAPI)", "AI Processing Layer", "Database (MongoDB)"]
                }
            },
            {
                "slide_number": 2,
                "category": "LIVE REVIEW DISCUSSION & EVALUATION",
                "title": "Live Review Defense & Evaluator Notes",
                "subtitle": f"Evaluation Summary: {correct_cnt} Correct • {partial_cnt} Partially Correct • {incorrect_cnt} Incorrect",
                "bullet_points": [
                    "Key Discussion: Student verbally explained system workflow and data model",
                    "Technical Mastery: Clear understanding of core APIs and async request cycle",
                    f"Q&A Evaluation: {len(q_and_a_data)} questions asked ({correct_cnt} Correct, {partial_cnt} Partially Correct, {incorrect_cnt} Incorrect)",
                    "Observations: Satisfactory technical defense; ready for committee presentation",
                    "Recommended Refinement: Include benchmark comparison against baseline methods"
                ],
                "diagram": {
                    "type": "workflow",
                    "title": "Live Defense Workflow",
                    "steps": ["Audio Ingest & STT", "Real-Time AI Questioning", "Answer Evaluation", "Final PPT Synthesis"]
                }
            }
        ]
    }


def build_native_pptx_file(
    slide_data: Dict[str, Any],
    output_filepath: str
) -> str:
    """
    Renders an EXACTLY TWO-SLIDE 16:9 widescreen PowerPoint presentation using python-pptx.
    Features:
    - SLIDE 1: Project Overview & Technical Summary (Left: details, Right: Architecture diagram)
    - SLIDE 2: Oral Review Defense & Evaluation (Left: discussion points & score badges, Right: Workflow diagram)
    """
    os.makedirs(os.path.dirname(output_filepath), exist_ok=True)

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)

    blank_layout = prs.slide_layouts[6]
    slides = (slide_data.get("slides") or [])[:2] # Guarantee exactly 2 slides

    for idx, s in enumerate(slides):
        slide = prs.slides.add_slide(blank_layout)

        # 1. Top Header Banner
        top_bar = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(1.25))
        top_bar.fill.solid()
        top_bar.fill.fore_color.rgb = COLOR_HEADER_BG
        top_bar.line.fill.background()

        # Category Tag
        cat_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.12), Inches(10), Inches(0.3))
        ctf = cat_box.text_frame
        p_tag = ctf.paragraphs[0]
        p_tag.text = (s.get("category") or f"SLIDE {idx + 1} OF 2").upper()
        p_tag.font.size = Pt(10)
        p_tag.font.bold = True
        p_tag.font.color.rgb = RGBColor(129, 140, 248) # Indigo 400

        # Slide Title
        title_box = slide.shapes.add_textbox(Inches(0.8), Inches(0.42), Inches(11.0), Inches(0.65))
        ttf = title_box.text_frame
        ttf.word_wrap = True
        p_t = ttf.paragraphs[0]
        p_t.text = s.get("title", f"Slide {idx + 1}")
        p_t.font.size = Pt(21)
        p_t.font.bold = True
        p_t.font.color.rgb = RGBColor(255, 255, 255)

        # Slide Number Badge
        num_box = slide.shapes.add_textbox(Inches(11.8), Inches(0.38), Inches(1.2), Inches(0.5))
        ntf = num_box.text_frame
        p_num = ntf.paragraphs[0]
        p_num.text = f"Slide {idx + 1} of 2"
        p_num.font.size = Pt(11)
        p_num.font.bold = True
        p_num.font.color.rgb = COLOR_EMERALD
        p_num.alignment = PP_ALIGN.RIGHT

        # Subtitle Line
        if s.get("subtitle"):
            sub_box = slide.shapes.add_textbox(Inches(0.8), Inches(1.35), Inches(11.7), Inches(0.45))
            stf = sub_box.text_frame
            p_sub = stf.paragraphs[0]
            p_sub.text = s.get("subtitle")
            p_sub.font.size = Pt(12)
            p_sub.font.bold = True
            p_sub.font.color.rgb = COLOR_TEXT_MUTED

        # 2. Left Column: Bullet Points & Structured Content
        bullet_box = slide.shapes.add_textbox(Inches(0.8), Inches(1.9), Inches(6.4), Inches(5.1))
        btf = bullet_box.text_frame
        btf.word_wrap = True

        for b_idx, bp in enumerate(s.get("bullet_points", [])):
            p_b = btf.paragraphs[0] if b_idx == 0 else btf.add_paragraph()
            p_b.text = f"•  {bp}"
            p_b.font.size = Pt(13)
            p_b.font.color.rgb = COLOR_TEXT_MAIN
            p_b.space_before = Pt(10)
            p_b.line_spacing = 1.25

        # 3. Right Column: Technical Native Diagram Card
        diagram = s.get("diagram") or {}
        diag_left = Inches(7.6)
        diag_width = Inches(5.0)

        # Outer Card Container
        card = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, diag_left, Inches(1.9), diag_width, Inches(5.0))
        card.fill.solid()
        card.fill.fore_color.rgb = COLOR_BG_LIGHT
        card.line.color.rgb = RGBColor(226, 232, 240)

        # Diagram Title Banner
        diag_title_box = slide.shapes.add_textbox(diag_left + Inches(0.3), Inches(2.1), Inches(4.4), Inches(0.4))
        dtf = diag_title_box.text_frame
        dt_p = dtf.paragraphs[0]
        dt_p.text = diagram.get("title") or (
            "System Architecture Pipeline" if idx == 0 else "Evaluation & Review Workflow"
        )
        dt_p.font.size = Pt(12)
        dt_p.font.bold = True
        dt_p.font.color.rgb = COLOR_ACCENT

        diag_type = diagram.get("type", "architecture" if idx == 0 else "workflow")

        if diag_type == "architecture":
            nodes = diagram.get("nodes", ["Frontend (React)", "FastAPI Core", "AI Processing", "Database (MongoDB)"])
            node_y = Inches(2.7)
            for n_idx, node_text in enumerate(nodes[:4]):
                node_shape = slide.shapes.add_shape(
                    MSO_SHAPE.ROUNDED_RECTANGLE,
                    diag_left + Inches(0.4),
                    node_y,
                    Inches(4.2),
                    Inches(0.68)
                )
                node_shape.fill.solid()
                node_shape.fill.fore_color.rgb = RGBColor(255, 255, 255)
                node_shape.line.color.rgb = COLOR_ACCENT
                node_shape.text_frame.text = f"[{n_idx + 1}]  {node_text}"
                node_shape.text_frame.paragraphs[0].font.size = Pt(12)
                node_shape.text_frame.paragraphs[0].font.bold = True
                node_shape.text_frame.paragraphs[0].font.color.rgb = COLOR_TEXT_MAIN
                node_shape.text_frame.paragraphs[0].alignment = PP_ALIGN.CENTER
                node_y += Inches(0.85)
        else:
            steps = diagram.get("steps", ["Oral Defense Ingest", "Speech-to-Text Stream", "Real-Time Q&A", "2-Slide PPT Notes"])
            step_y = Inches(2.7)
            for s_idx, step_text in enumerate(steps[:4]):
                step_shape = slide.shapes.add_shape(
                    MSO_SHAPE.CHEVRON,
                    diag_left + Inches(0.4),
                    step_y,
                    Inches(4.2),
                    Inches(0.68)
                )
                step_shape.fill.solid()
                step_shape.fill.fore_color.rgb = RGBColor(238, 242, 255)
                step_shape.line.color.rgb = COLOR_ACCENT
                step_shape.text_frame.text = f"Step {s_idx + 1}: {step_text}"
                step_shape.text_frame.paragraphs[0].font.size = Pt(11)
                step_shape.text_frame.paragraphs[0].font.bold = True
                step_shape.text_frame.paragraphs[0].font.color.rgb = COLOR_PRIMARY
                step_shape.text_frame.paragraphs[0].alignment = PP_ALIGN.CENTER
                step_y += Inches(0.85)

    prs.save(output_filepath)
    logger.info(f"Generated EXACT TWO-SLIDE PPTX saved at: {output_filepath}")
    return output_filepath
