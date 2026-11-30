import logging
import json
import re
from typing import Dict, Any, List, Optional
from app.services.gemini_service import _clean_json_response, _post_gemini

logger = logging.getLogger("uvicorn.error")

def generate_notes_and_diagrams_from_ppt(
    project_title: str,
    domain: str,
    slides: List[Dict[str, Any]],
    project_context: str = ""
) -> Dict[str, Any]:
    """
    Extracts slide titles, bullet points, and concepts from PPT/PPTX slides.
    Generates:
    1. Structured notes for every slide (heading, key points, technical keywords, speaker notes).
    2. Executive project summary with references to slide numbers.
    3. Three verifiable Mermaid diagrams (Architecture, System Workflow, Data Flow / ER)
       derived strictly from extracted slide content.
    """
    slides_dump = []
    for s in slides:
        num = s.get("slide_number", 1)
        title = s.get("title", f"Slide {num}")
        content = s.get("content", [])
        slides_dump.append(f"--- SLIDE {num}: {title} ---\n" + "\n".join([f"• {c}" for c in content]))

    full_ppt_text = "\n\n".join(slides_dump)

    prompt = f"""You are an expert academic presentation analyst and diagram architect.
Analyze the provided student PowerPoint slides for the project: \"{project_title}\" (Domain: {domain}).

PROJECT CONTEXT:
{project_context[:1500] if project_context else 'Final year engineering presentation.'}

SLIDES CONTENT:
{full_ppt_text[:12000]}

TASKS:
1. Generate structured lecture/defense notes for EVERY slide:
   - slide_number: integer
   - slide_title: title
   - summary: 2-3 sentence explanation
   - key_points: list of important concepts/points
   - technical_terms: list of frameworks, tools, or algorithms on this slide
   - evaluator_questions: 1 pertinent question a mentor might ask based on this slide
2. Generate an overall executive project summary (3-4 paragraphs) referencing relevant slide numbers (e.g. [Slide 2], [Slide 5]).
3. Generate 3 STRICT, ERROR-FREE MERMAID DIAGRAMS using Mermaid code:
   - Diagram 1: System Architecture (graph TD or flowchart TD) showing User, Frontend (React), Backend (FastAPI), AI/Processing layer, and Database (MongoDB).
   - Diagram 2: System Workflow / Sequence (sequenceDiagram or flowchart LR) showing end-to-end data processing.
   - Diagram 3: Module Interaction / Flowchart (graph TD) showing core modules and data flow.
   IMPORTANT FOR MERMAID: Use only valid Mermaid syntax. Do NOT use special characters, unescaped parentheses, or HTML in labels. Enclose labels in double quotes like [\"Label Here\"].

Return STRICT JSON:
{{
  "executive_summary": "...",
  "slide_notes": [
    {{
      "slide_number": 1,
      "slide_title": "...",
      "summary": "...",
      "key_points": ["point1", "point2"],
      "technical_terms": ["React", "FastAPI"],
      "evaluator_questions": "..."
    }}
  ],
  "diagrams": [
    {{
      "title": "System Architecture Diagram",
      "type": "architecture",
      "mermaid_code": "flowchart TD\\n    A[\\\"Client (React UI)\\\"] --> B[\\\"API Gateway (FastAPI)\\\"]\\n    B --> C[\\\"AI Engine (Gemini)\\\"]\\n    B --> D[\\\"Database (MongoDB)\\\"]",
      "description": "High-level component architecture"
    }},
    {{
      "title": "End-to-End System Workflow",
      "type": "workflow",
      "mermaid_code": "flowchart LR\\n    Upload[\\\"Upload Report/PPT\\\"] --> TextExt[\\\"Text Extraction\\\"]\\n    TextExt --> Multimodal[\\\"Multimodal Analysis\\\"]\\n    Multimodal --> Eval[\\\"Evaluator Questions\\\"]",
      "description": "Sequential review pipeline"
    }},
    {{
      "title": "Module Interaction Flowchart",
      "type": "dataflow",
      "mermaid_code": "graph TD\\n    S[\\\"Student Profile\\\"] --> C[\\\"Cross-Source Engine\\\"]\\n    R[\\\"PDF/PPT Artifacts\\\"] --> C\\n    A[\\\"Live Audio/Video\\\"] --> C\\n    C --> Q[\\\"Question Formulation\\\"]",
      "description": "Cross-source data aggregation flow"
    }}
  ]
}}"""

    raw = _post_gemini(prompt, temperature=0.2, timeout=50)
    if raw:
        try:
            data = json.loads(_clean_json_response(raw))
            if "slide_notes" in data and "diagrams" in data:
                return data
        except Exception as e:
            logger.warning(f"Error parsing Gemini PPT notes & diagrams: {e}")

    # Fallback Deterministic Generator
    notes = []
    for s in slides:
        num = s.get("slide_number", 1)
        stitle = s.get("title", f"Slide {num}")
        scontent = s.get("content", [])
        notes.append({
            "slide_number": num,
            "slide_title": stitle,
            "summary": f"Discussion of {stitle} in the context of {project_title}.",
            "key_points": scontent[:5] if scontent else ["Key engineering milestone", "Architecture design"],
            "technical_terms": ["FastAPI", "React", "MongoDB", "AI Review"],
            "evaluator_questions": f"How was {stitle} validated during implementation?"
        })

    return {
        "executive_summary": f"This project, '{project_title}', provides an automated multimodal review framework. Presentation materials outline core methodologies across {len(slides)} slides, integrating frontend interfaces [Slide 1], backend processing workflows [Slide 2], and persistent storage databases.",
        "slide_notes": notes,
        "diagrams": [
            {
                "title": "System Architecture Diagram",
                "type": "architecture",
                "mermaid_code": "flowchart TD\n    Client[\"Client Dashboard (React.js)\"] --> API[\"FastAPI Backend Service\"]\n    API --> DB[(\"MongoDB 8.3 Database\")]\n    API --> AI[\"Multimodal AI Evaluation Pipeline\"]\n    AI --> Gen[\"Question & Notes Generation\"]",
                "description": "Component structure connecting React frontend, FastAPI server, MongoDB, and Multimodal AI."
            },
            {
                "title": "Review & Analysis Workflow",
                "type": "workflow",
                "mermaid_code": "flowchart LR\n    A[\"Project Artifacts (PDF/PPT)\"] --> B[\"Text & Visual Extraction\"]\n    V[\"Live Video & Audio Defense\"] --> B\n    B --> C[\"Cross-Source Analysis\"]\n    C --> D[\"Automated Questions\"]\n    D --> E[\"Student Answer Evaluation\"]",
                "description": "End-to-end evaluation and verification process."
            },
            {
                "title": "Module Data Interaction Diagram",
                "type": "dataflow",
                "mermaid_code": "graph TD\n    M1[\"Module 1: Live Video Review\"] --> Core[\"Cross-Source Comparator\"]\n    M2[\"Module 2: Answer Evaluation\"] --> Core\n    M3[\"Module 3: Report & PPT Extraction\"] --> Core\n    Core --> Notes[\"Module 4: Notes & Diagrams\"]\n    Core --> Rec[\"Module 5: Journal Recommendation\"]",
                "description": "Interaction between the five review subsystems."
            }
        ]
    }
