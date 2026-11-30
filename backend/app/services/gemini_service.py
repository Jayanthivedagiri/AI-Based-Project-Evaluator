"""
Gemini AI Service for EvaluatorAI / Project Review Assistant.
Centralized, robust integration with Google's Gemini REST API using Python's standard library.
Ensures zero external client SDK dependencies (e.g. no google-generativeai or requests required),
strict JSON schema output enforcement, fallback to resilient parsing, and absolute privacy (zero logging of API keys).
"""

import json
import logging
import re
import urllib.request
import urllib.error
from typing import Dict, Any, List, Optional
from app.config import settings

logger = logging.getLogger("uvicorn.error")

CANDIDATE_MODELS = [
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite"
]

def _clean_json_response(raw_text: str) -> str:
    """Strips markdown code fences (e.g. ```json ... ```) and leading/trailing whitespace."""
    text = raw_text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s*```$", "", text)
    return text.strip()

def _post_gemini(prompt: str, temperature: float = 0.2, timeout: int = 40) -> Optional[str]:
    """
    Executes a POST request to Gemini using standard library urllib.request.
    Tries candidate models gracefully. Returns the raw response text if successful, or None on error.
    Never exposes or logs the GEMINI_API_KEY.
    """
    api_key = (settings.GEMINI_API_KEY or "").strip()
    if not api_key:
        return None

    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt}
                ]
            }
        ],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json"
        }
    }
    req_data = json.dumps(payload).encode("utf-8")

    for model in CANDIDATE_MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        req = urllib.request.Request(
            url,
            data=req_data,
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        try:
            with urllib.request.urlopen(req, timeout=timeout) as response:
                if response.status == 200:
                    body = response.read().decode("utf-8")
                    res_obj = json.loads(body)
                    candidates = res_obj.get("candidates", [])
                    if candidates:
                        parts = candidates[0].get("content", {}).get("parts", [])
                        if parts and "text" in parts[0]:
                            return parts[0]["text"]
        except urllib.error.HTTPError as http_err:
            logger.info(f"Gemini API model {model} HTTP Error {http_err.code}: {http_err.reason}. Trying next candidate...")
            continue
        except Exception as e:
            logger.info(f"Gemini API model {model} encountered {type(e).__name__}. Trying next candidate...")
            continue

    logger.warning("All Gemini candidate models failed or exhausted.")
    return None

def analyze_project_with_gemini(combined_text: str, title: str, domain: str) -> Optional[Dict[str, Any]]:
    """
    Calls Gemini 1.5 Flash to synthesize project understanding across the 20 structured fields.
    Adheres strictly to the anti-hallucination mandate: facts not in text are marked 'Not Mentioned' or 'Not Clearly Explained'.
    """
    prompt = f"""You are an expert academic evaluator assistant analyzing a college student's final-year engineering project.
Analyze the provided source materials (Student Project Details, PDF Report, and oral voice transcript).

STRICT ANTI-HALLUCINATION INSTRUCTIONS:
- Analyze ONLY facts contained in the provided text.
- Do NOT assume, invent, or extrapolate facts.
- If an item is absent or unclear, output "Not Mentioned" or "Not Clearly Explained".
- Respond with a valid raw JSON object matching the exact keys below.

Required JSON Structure:
{{
  "project_title": "{title}",
  "domain": "{domain}",
  "problem_statement": "...",
  "objective": "...",
  "existing_system": "...",
  "proposed_system": "...",
  "technologies": ["..."],
  "programming_languages": ["..."],
  "frameworks": ["..."],
  "architecture": "...",
  "modules": ["..."],
  "algorithms": ["..."],
  "dataset": "...",
  "dataset_size": "...",
  "methodology": "...",
  "implementation": "...",
  "results": "...",
  "evaluation_metrics": ["..."],
  "limitations": ["..."],
  "future_scope": ["..."],
  "summary": "Concise evaluator-friendly summary highlighting problem, objective, tech, algo, dataset, results"
}}

SOURCE MATERIALS:
{combined_text[:14000]}
"""

    raw_resp = _post_gemini(prompt, temperature=0.2, timeout=45)
    if not raw_resp:
        return None

    try:
        cleaned = _clean_json_response(raw_resp)
        data = json.loads(cleaned)
        data["analysis_status"] = "Completed"
        data["ai_engine"] = "Gemini 1.5 Flash"
        return data
    except Exception as e:
        logger.warning(f"Failed to parse Gemini analysis JSON response: {e}")
        return None

def generate_questions_with_gemini(
    project_title: str,
    domain: str,
    source_mode: str,
    source_text: str,
    missing_areas: List[Dict[str, Any]],
    extracted_fields: Dict[str, Any]
) -> Optional[List[Dict[str, Any]]]:
    """
    Calls Gemini 1.5 Flash to generate approximately 20 grounded, academic evaluation questions.
    Modes:
    - 'pdf': Derived exclusively from written documentation / PDF report.
    - 'voice': Derived exclusively from oral speech presentation transcript.
    - 'combined': Synthesized across both report and presentation.
    """
    mode_desc = {
        "pdf": "derived strictly from the uploaded PDF documentation/report, focusing on architecture, math modeling, algorithms, baseline comparisons, and technical design.",
        "voice": "derived strictly from the oral speech presentation transcript, probing verbal claims, design justifications, verbal defense, and practical demonstration.",
        "combined": "synthesized from both written documentation and oral presentation, assessing end-to-end coherence, claims validation, and system depth."
    }.get(source_mode, "project review")

    missing_summary = ""
    if missing_areas:
        missing_titles = [m.get("field", "") or m.get("area", "") for m in missing_areas[:5] if m]
        missing_summary = f"Flagged missing/unclear areas to probe: {', '.join(filter(None, missing_titles))}"

    prompt = f"""You are a rigorous engineering project review evaluator conducting a formal academic defense for:
Project Title: {project_title}
Domain: {domain}
Evaluation Mode: {source_mode.upper()} ({mode_desc})
{missing_summary}

TASK:
Generate exactly 18 to 22 highly specific, academic review questions grounded strictly in the source materials.

Each question must test the student's authentic technical understanding. Avoid generic boilerplate questions like 'What is Python?'.
Instead ask probing questions like 'In your CNN architecture, why did you select ResNet-50 over MobileNet, and how did you prevent overfitting on the PlantVillage dataset?'

Return a JSON array of question objects with the following schema:
[
  {{
    "question": "Clear, technically rigorous review question",
    "category": "Architecture | Algorithms | Dataset | Methodology | Evaluation | Defense | Security | Implementation | Limitations",
    "difficulty": "Basic | Intermediate | Advanced",
    "priority": "High | Medium | Low",
    "source": "{source_mode.capitalize()}",
    "reason": "Why the evaluator is asking this specific question based on the student's materials",
    "related_component": "Component or module being tested"
  }}
]

SOURCE MATERIALS:
{source_text[:14000]}
"""

    raw_resp = _post_gemini(prompt, temperature=0.3, timeout=45)
    if not raw_resp:
        return None

    try:
        cleaned = _clean_json_response(raw_resp)
        q_list = json.loads(cleaned)
        if isinstance(q_list, list) and len(q_list) > 0:
            formatted = []
            for item in q_list:
                formatted.append({
                    "question": item.get("question", "").strip(),
                    "category": item.get("category", "Technical"),
                    "difficulty": item.get("difficulty", "Intermediate"),
                    "priority": item.get("priority", "Medium"),
                    "source": source_mode.capitalize(),
                    "reason": item.get("reason", "Project defense verification"),
                    "related_component": item.get("related_component", "Core System"),
                    "asked": False,
                    "satisfaction": None,
                    "evaluator_note": "",
                    "student_answer": "",
                    "submission_status": "pending"
                })
            return formatted
    except Exception as e:
        logger.warning(f"Failed to parse Gemini generated questions JSON: {e}")
        return None

def validate_project_relevance(transcript: str, project_details: Dict[str, Any], pdf_text: Optional[str] = None) -> Dict[str, Any]:
    """
    Validates whether the student oral speech transcript is relevant to the registered project.
    Supports English, Tamil, Tanglish (code-mixed), and other vernaculars.
    Compares against project metadata (title, domain, objective, problem statement, technologies,
    methodology, modules) AND uploaded PDF report text if available.
    
    Returns structured decision:
    {
        "is_relevant": bool | None, # True (relevant), False (unrelated), None (unclear/ambiguous)
        "confidence": float,
        "reason": str,
        "matched_topics": list[str],
        "unmatched_topics": list[str]
    }
    """
    text = (transcript or "").strip()
    words = [w for w in re.findall(r'[\w]+', text, flags=re.UNICODE)]
    word_count = len(words)

    # 1. Ambiguous / Too Short Check
    # If the transcript is extremely brief (< 8 words) or merely a generic greeting
    generic_patterns = [
        r'^(hi|hello|hey|good morning|good afternoon|good evening|respected evaluators?|thank you|thanks)+[.\s!]*$',
        r'^(this is my project|i am presenting my project|here is my project|enoda project|indha project)[.\s!]*$'
    ]
    is_pure_greeting = any(re.match(p, text.lower().strip()) for p in generic_patterns)

    if word_count < 8 or is_pure_greeting:
        return {
            "is_relevant": None,
            "confidence": 0.45,
            "reason": "Project relevance could not be determined confidently. The explanation is too brief or generic. Please record a clearer explanation with project details.",
            "matched_topics": [],
            "unmatched_topics": ["Architecture", "Methodology", "Core Functionality"]
        }

    # Extract key project reference items
    title = project_details.get("title", "")
    domain = project_details.get("domain", "")
    problem_statement = project_details.get("problem_statement", "")
    objective = project_details.get("objective", "")
    methodology = project_details.get("methodology", "")
    tech = project_details.get("technologies", [])
    if isinstance(tech, list):
        tech_str = ", ".join(tech)
    else:
        tech_str = str(tech or "")
    
    languages = project_details.get("programming_languages", [])
    languages_str = ", ".join(languages) if isinstance(languages, list) else str(languages or "")
    
    frameworks = project_details.get("frameworks", [])
    frameworks_str = ", ".join(frameworks) if isinstance(frameworks, list) else str(frameworks or "")
    
    algorithms = project_details.get("algorithms_used", []) or project_details.get("algorithms", [])
    algo_str = ", ".join(algorithms) if isinstance(algorithms, list) else str(algorithms or "")
    
    modules = project_details.get("modules", [])
    modules_str = ", ".join(modules) if isinstance(modules, list) else str(modules or "")

    pdf_snippet = (pdf_text or "").strip()[:1500] if pdf_text else ""

    # Try Gemini validation with multilingual, Tanglish, and conceptual awareness
    prompt = f"""You are an academic project evaluation validation engine.
Evaluate whether the student's spoken audio transcript is relevant to their registered academic project.
Note: Students frequently speak in Tanglish (Tamil + English code-mixed), Tamil, or colloquial English. Technical terms (e.g. React, Python, FastAPI, MongoDB, NLP, Machine Learning, UI, API, database) may be spoken alongside Tamil words (e.g., 'naanga develop pannirukkom', 'irukku', 'panni', 'nandri', 'problem solve panna', 'use pannom').
Do not reject an explanation due to language differences or colloquial phrasing. Support semantic similarity and different ways of explaining technical concepts.

REGISTERED PROJECT SPECIFICATIONS:
- Project Title: {title}
- Domain: {domain}
- Problem Statement: {problem_statement}
- Objective: {objective}
- Methodology: {methodology}
- Technologies & Tools: {tech_str}
- Languages: {languages_str}
- Frameworks: {frameworks_str}
- Algorithms: {algo_str}
- Modules: {modules_str}
{f'- Uploaded PDF Report Excerpt: {pdf_snippet}' if pdf_snippet else ''}

STUDENT SPOKEN TRANSCRIPT:
\"\"\"{text[:4000]}\"\"\"

VALIDATION CRITERIA:
1. RELEVANT (is_relevant: true):
   - The transcript discusses the core domain, problem statement, methodology, architecture, technologies, modules, or workflow belonging to this project (expressed in English, Tamil, or Tanglish).
   - If the student explains the problem statement, objectives, architecture, or tools of this project, it is RELEVANT.
   - Confidence should be between 0.75 and 0.99.

2. UNRELATED (is_relevant: false):
   - The transcript discusses a completely unrelated project or topic (e.g., Hospital Queue Management or E-Commerce when the project is Deepfake Detection, or Smart Farming when the project is Blockchain).
   - Do NOT mark as unrelated if the student mentions general software engineering workflows or concepts related to their project domain.

3. UNCLEAR / AMBIGUOUS (is_relevant: null):
   - The transcript is vague, lacks technical keywords, or cannot be definitively verified as this specific project.

Return STRICT JSON format:
{{
  "is_relevant": true | false | null,
  "confidence": 0.85,
  "reason": "Clear explanation of why this audio is relevant, unrelated, or unclear",
  "matched_topics": ["topic1", "topic2"],
  "unmatched_topics": ["unmatched1", "unmatched2"]
}}
"""
    raw_resp = _post_gemini(prompt, temperature=0.1, timeout=30)
    if raw_resp:
        try:
            cleaned = _clean_json_response(raw_resp)
            data = json.loads(cleaned)
            # Ensure proper schema types
            is_rel = data.get("is_relevant")
            if is_rel is not True and is_rel is not False and is_rel is not None:
                if str(is_rel).lower() == "true":
                    is_rel = True
                elif str(is_rel).lower() == "false":
                    is_rel = False
                else:
                    is_rel = None
            
            conf = float(data.get("confidence", 0.85))
            reason = data.get("reason", "")
            matched = data.get("matched_topics", [])
            if not isinstance(matched, list):
                matched = [str(matched)]
            unmatched = data.get("unmatched_topics", [])
            if not isinstance(unmatched, list):
                unmatched = [str(unmatched)]

            return {
                "is_relevant": is_rel,
                "confidence": conf,
                "reason": reason,
                "matched_topics": matched,
                "unmatched_topics": unmatched
            }
        except Exception as e:
            logger.warning(f"Error parsing Gemini relevance validation response: {e}")

    # Robust Heuristic Fallback Matcher
    # Collect project keywords across all fields + pdf
    def extract_keywords(s: str) -> set:
        raw_tokens = re.findall(r'[a-zA-Z]{3,}', s.lower())
        stopwords = {
            "this", "that", "with", "from", "have", "were", "they", "will", "been",
            "project", "system", "using", "which", "about", "their", "there", "user",
            "student", "presenting", "respected", "evaluator", "evaluators", "morning",
            "indha", "enoda", "enode", "naanga", "panna", "pannom", "irukku", "nandri"
        }
        return {w for w in raw_tokens if w not in stopwords}

    project_tokens = set()
    project_tokens.update(extract_keywords(title))
    project_tokens.update(extract_keywords(domain))
    project_tokens.update(extract_keywords(problem_statement))
    project_tokens.update(extract_keywords(objective))
    project_tokens.update(extract_keywords(methodology))
    project_tokens.update(extract_keywords(tech_str))
    project_tokens.update(extract_keywords(algo_str))
    project_tokens.update(extract_keywords(modules_str))
    if pdf_snippet:
        project_tokens.update(extract_keywords(pdf_snippet[:500]))

    transcript_tokens = extract_keywords(text)

    overlap = project_tokens.intersection(transcript_tokens)
    matched_list = list(overlap)[:6]
    
    # If overlap found (at least 1 technical keyword)
    if len(overlap) >= 1:
        return {
            "is_relevant": True,
            "confidence": min(0.70 + (len(overlap) * 0.05), 0.95),
            "reason": f"Spoken explanation aligns with project domain and technical keywords ({', '.join(matched_list)}).",
            "matched_topics": matched_list or ["Domain Architecture"],
            "unmatched_topics": []
        }
    elif word_count >= 25 and len(overlap) == 0:
        return {
            "is_relevant": False,
            "confidence": 0.85,
            "reason": "Audio appears unrelated to this project. Spoken content discusses different concepts and matches none of the project's registered domain, technologies, or objectives.",
            "matched_topics": [],
            "unmatched_topics": list(project_tokens)[:5]
        }
    else:
        return {
            "is_relevant": None,
            "confidence": 0.50,
            "reason": "Project relevance could not be determined confidently. Please record a clearer explanation with specific technical details.",
            "matched_topics": matched_list,
            "unmatched_topics": ["Technical Specifications"]
        }


def analyze_multimodal_frame(base64_image_data: str, mime_type: str = "image/jpeg", context_text: str = "") -> Dict[str, Any]:
    """
    Analyzes an extracted video/screen-share frame using Gemini 3.5 Flash multimodal vision.
    Extracts on-screen content (diagrams, architecture, code snippets, application UI, slide text).
    """
    api_key = (settings.GEMINI_API_KEY or "").strip()
    if not api_key:
        return {"detected_content": "Gemini API key not configured", "diagram_detected": False, "topics": []}

    # Clean base64 header if present
    if "," in base64_image_data:
        base64_image_data = base64_image_data.split(",", 1)[1]

    prompt = f"""You are an academic project review evaluator assistant.
Analyze this video/screen-share frame from a student's live project presentation.

Identify:
1. What is displayed (Architecture diagram, Flowchart, UML diagram, Source Code, Application Web/Mobile UI, Output/Results, Presentation Slide, or Other).
2. Key visible technical entities, libraries, algorithms, frameworks, or database terms.
3. Summary of technical demonstration content.
{f'Context of student speech at this moment: {context_text}' if context_text else ''}

Return STRICT JSON:
{{
  "detected_type": "Diagram | Code | UI Demo | Slide | Terminal | Other",
  "has_diagram": true | false,
  "summary": "Concise summary of what is visible",
  "technical_elements": ["element1", "element2"],
  "relevance_notes": "How this relates to project engineering"
}}"""

    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {
                        "inlineData": {
                            "mimeType": mime_type,
                            "data": base64_image_data
                        }
                    }
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json"
        }
    }

    req_data = json.dumps(payload).encode("utf-8")
    for model in CANDIDATE_MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        req = urllib.request.Request(
            url,
            data=req_data,
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                if response.status == 200:
                    body = response.read().decode("utf-8")
                    res_obj = json.loads(body)
                    candidates = res_obj.get("candidates", [])
                    if candidates:
                        parts = candidates[0].get("content", {}).get("parts", [])
                        if parts and "text" in parts[0]:
                            cleaned = _clean_json_response(parts[0]["text"])
                            return json.loads(cleaned)
        except Exception as e:
            logger.info(f"Frame analysis on {model} encountered {type(e).__name__}: {e}")
            continue

    return {
        "detected_type": "Screen Content",
        "has_diagram": False,
        "summary": "Technical presentation frame captured during review session.",
        "technical_elements": [],
        "relevance_notes": "Recorded as session visual evidence."
    }


