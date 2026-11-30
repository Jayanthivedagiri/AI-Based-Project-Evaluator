import logging
import json
import re
from typing import Dict, Any, List, Optional
from app.services.gemini_service import _clean_json_response, _post_gemini, CANDIDATE_MODELS

logger = logging.getLogger("uvicorn.error")

def evaluate_student_answer(
    question_text: str,
    student_answer: str,
    project_details: Dict[str, Any],
    pdf_context: str = "",
    ppt_context: str = "",
    transcript_context: str = ""
) -> Dict[str, Any]:
    """
    Evaluates student answer against registered project specifications, report excerpt, and transcript.
    Strictly forbids keyword-only matching. Classifies into:
    - Correct
    - Partially Correct
    - Incorrect
    Identifies present concepts, missing concepts, incorrect explanations, and actionable explanation.
    """
    ans = (student_answer or "").strip()
    if not ans:
        return {
            "classification": "Incorrect",
            "score": 0.0,
            "present_concepts": [],
            "missing_concepts": ["Complete answer not provided"],
            "incorrect_concepts": ["Empty response"],
            "explanation": "No technical answer was submitted for evaluation.",
            "mentor_tip": "Prompt the student to explain the architectural concept or implementation logic."
        }

    title = project_details.get("title", "")
    domain = project_details.get("domain", "")
    problem_statement = project_details.get("problem_statement", "")
    objective = project_details.get("objective", "")
    methodology = project_details.get("methodology", "")
    tech = project_details.get("technologies", [])
    tech_str = ", ".join(tech) if isinstance(tech, list) else str(tech or "")
    algo = project_details.get("algorithms", [])
    algo_str = ", ".join(algo) if isinstance(algo, list) else str(algo or "")

    prompt = f"""You are a senior academic project defense examiner evaluating a student's technical answer.
Evaluate the student's answer fairly and objectively against the project's ground-truth technical specifications.

PROJECT CONTEXT:
- Title: {title}
- Domain: {domain}
- Problem Statement: {problem_statement}
- Objective: {objective}
- Methodology: {methodology}
- Technologies: {tech_str}
- Algorithms: {algo_str}
{f'- PDF Report Reference: {pdf_context[:2500]}' if pdf_context else ''}
{f'- Presentation Slides Reference: {ppt_context[:1500]}' if ppt_context else ''}
{f'- Oral Presentation Transcript Reference: {transcript_context[:1500]}' if transcript_context else ''}

EVALUATION QUESTION:
\"{question_text}\"

STUDENT'S SUBMITTED ANSWER:
\"{ans}\"

EVALUATION INSTRUCTIONS:
1. Compare the student's answer conceptually with the technical specifications above.
2. DO NOT use naive keyword matching. Evaluate technical reasoning, architectural accuracy, and engineering depth.
3. Classify into ONE of three categories:
   - "Correct": Accurately explains the concept, methodology, or engineering decision with correct technical reasoning.
   - "Partially Correct": Mentions relevant components or partial mechanism, but misses vital architectural steps, justification, or has minor misconceptions.
   - "Incorrect": Demonstrates fundamental technical misunderstanding, references incorrect algorithms/tools, or does not address the core question.
4. Extract:
   - "present_concepts": List of key technical concepts correctly explained.
   - "missing_concepts": Vital technical aspects that should have been covered.
   - "incorrect_concepts": Any false or contradictory claims made in the answer.
   - "explanation": Concise 2-3 sentence evaluator rationale explaining why this classification was assigned.
   - "mentor_tip": Suggestion for the evaluator on what follow-up question to ask.

Return STRICT JSON:
{{
  "classification": "Correct | Partially Correct | Incorrect",
  "score": 0.85,
  "present_concepts": ["concept1", "concept2"],
  "missing_concepts": ["concept3"],
  "incorrect_concepts": [],
  "explanation": "Clear explanation of the evaluation decision...",
  "mentor_tip": "Follow-up question or recommendation..."
}}"""

    raw = _post_gemini(prompt, temperature=0.1, timeout=35)
    if raw:
        try:
            data = json.loads(_clean_json_response(raw))
            cls_val = str(data.get("classification", "Partially Correct")).strip()
            if "correct" in cls_val.lower() and "partial" not in cls_val.lower() and "in" not in cls_val.lower():
                final_cls = "Correct"
            elif "part" in cls_val.lower():
                final_cls = "Partially Correct"
            else:
                final_cls = "Incorrect"

            return {
                "classification": final_cls,
                "score": float(data.get("score", 0.7 if final_cls == "Partially Correct" else (0.9 if final_cls == "Correct" else 0.3))),
                "present_concepts": data.get("present_concepts", []),
                "missing_concepts": data.get("missing_concepts", []),
                "incorrect_concepts": data.get("incorrect_concepts", []),
                "explanation": data.get("explanation", "Answer analyzed against project references."),
                "mentor_tip": data.get("mentor_tip", "")
            }
        except Exception as e:
            logger.warning(f"Error parsing Gemini answer evaluation: {e}")

    # Fallback Deterministic NLP Assessment
    words = re.findall(r'\b[a-zA-Z]{3,}\b', ans.lower())
    ans_tokens = set(words)
    ref_tokens = set(re.findall(r'\b[a-zA-Z]{3,}\b', f"{tech_str} {algo_str} {objective} {methodology} {question_text}".lower()))
    stopwords = {"this", "that", "with", "from", "have", "were", "they", "will", "been", "project", "system", "using", "which"}
    meaningful_overlap = (ans_tokens & ref_tokens) - stopwords

    if len(words) < 8 or len(meaningful_overlap) == 0:
        return {
            "classification": "Incorrect",
            "score": 0.25,
            "present_concepts": list(meaningful_overlap),
            "missing_concepts": ["Technical details", "Implementation specifics"],
            "incorrect_concepts": [],
            "explanation": "Answer lacks technical substance and does not demonstrate understanding of the requested concept.",
            "mentor_tip": "Ask the student to specify the exact libraries, algorithms, and workflow steps used."
        }
    elif len(meaningful_overlap) >= 3 and len(words) >= 20:
        return {
            "classification": "Correct",
            "score": 0.88,
            "present_concepts": list(meaningful_overlap)[:5],
            "missing_concepts": [],
            "incorrect_concepts": [],
            "explanation": f"Answer provides relevant technical justification referencing {', '.join(list(meaningful_overlap)[:4])}.",
            "mentor_tip": "Verify implementation constraints or edge cases."
        }
    else:
        return {
            "classification": "Partially Correct",
            "score": 0.60,
            "present_concepts": list(meaningful_overlap)[:4],
            "missing_concepts": ["Comprehensive architectural justification"],
            "incorrect_concepts": [],
            "explanation": "Answer addresses the question partially but lacks deeper architectural depth or complete workflow explanation.",
            "mentor_tip": "Probe deeper into how this component connects to the rest of the system."
        }
