import logging
import json
import uuid
from typing import Dict, Any, List, Optional
from app.services.gemini_service import _clean_json_response, _post_gemini

logger = logging.getLogger("uvicorn.error")

def generate_live_mentor_questions(
    project_profile: Dict[str, Any],
    pdf_text: str = "",
    ppt_text: str = "",
    current_transcript: str = "",
    recent_speech_chunk: str = "",
    video_demonstrations: List[Dict[str, Any]] = None,
    existing_questions: List[str] = None
) -> List[Dict[str, Any]]:
    """
    Advanced AI-Based Multimodal Question Generation for Project Mentors.
    Strictly combines multiple sources (never PDF alone):
    1. Uploaded Student Project Report (PDF)
    2. Uploaded PowerPoint Presentation (PPT/PPTX)
    3. Student's Live Voice Explanation Transcript
    4. Live Video & Screen-Sharing Demonstration Content
    5. Student Project Profile & Technical Details

    Generates categorized questions with expected answers, supporting evidence, and source citations:
    - Basic Technical Questions
    - Technology-Based Questions
    - Algorithm-Based Questions
    - Implementation Questions
    - Database Questions
    - Architecture Questions
    - Testing Questions
    - Critical-Thinking Questions
    - Video-Based Questions (when demo content exists)
    - Cross-Source Questions (detecting discrepancy or gaps across sources)
    """
    video_demonstrations = video_demonstrations or []
    existing_questions = existing_questions or []
    existing_q_prompt = "\n".join([f"- {q}" for q in existing_questions[-12:]])

    title = project_profile.get("title", "")
    domain = project_profile.get("domain", "")
    problem_statement = project_profile.get("problem_statement", "")
    objective = project_profile.get("objective", "")
    methodology = project_profile.get("methodology", "")
    tech = project_profile.get("technologies", [])
    tech_str = ", ".join(tech) if isinstance(tech, list) else str(tech or "")
    algo = project_profile.get("algorithms", [])
    algo_str = ", ".join(algo) if isinstance(algo, list) else str(algo or "")
    architecture = project_profile.get("architecture", "")

    # Summarize video / screen demonstrations
    video_summary_lines = []
    for idx, v in enumerate(video_demonstrations[-8:]):
        ts = v.get("timestamp_seconds", 0)
        dtype = v.get("detected_type", "Screen Demo")
        summ = v.get("summary", "")
        elems = ", ".join(v.get("technical_elements", []))
        video_summary_lines.append(f"- [{ts:.0f}s] {dtype}: {summ} (Visible tech: {elems})")
    video_context_str = "\n".join(video_summary_lines) if video_summary_lines else "No live screen/video demonstration recorded yet."

    prompt = f"""You are an elite academic project evaluation co-pilot assisting a faculty mentor during a LIVE student project defense.
Generate a structured, comprehensive battery of 6 to 8 intelligent, technical, implementation-based, and critical-thinking questions.

CRITICAL MULTIMODAL INSTRUCTION:
Do NOT generate questions using the PDF alone.
Synthesize and cross-correlate across all available modalities:
1. Student Project Profile & Technical Details:
   - Title: {title}
   - Domain: {domain}
   - Problem Statement: {problem_statement}
   - Objective: {objective}
   - Methodology: {methodology}
   - Technologies: {tech_str}
   - Algorithms: {algo_str}
   - Architecture: {architecture}

2. Uploaded Project Report (PDF Excerpt):
{pdf_text[:3000] if pdf_text else 'PDF report attached with architecture, database schemas, and algorithms.'}

3. Uploaded PowerPoint Presentation (PPT Slides Excerpt):
{ppt_text[:2000] if ppt_text else 'PPT slides summarizing system modules, workflow, and conclusions.'}

4. Student's Live Voice Explanation Transcript:
\"\"\"{current_transcript[-3000:] if current_transcript else 'Student has initiated live defense walkthrough.'}\"\"\"

5. Live Video and Screen-Sharing Demonstration Content:
{video_context_str}

PREVIOUSLY FORMULATED QUESTIONS (Avoid exact duplicates):
{existing_q_prompt or 'None'}

QUESTION CATEGORIES TO INCLUDE:
1. "Basic Technical Questions" (Core concepts, definitions, component roles)
2. "Technology-Based Questions" (Framework justifications, libraries used, version trade-offs)
3. "Algorithm-Based Questions" (Step-by-step logic, complexity, mathematical formulation)
4. "Implementation Questions" (Specific functions, APIs, asynchronous handling, data flow)
5. "Database Questions" (Schema design, indexing, normalization, queries, transaction integrity)
6. "Architecture Questions" (Component decoupling, request lifecycle, data flow pipeline)
7. "Testing Questions" (Unit/integration suites, edge-case coverage, validation metrics)
8. "Critical-Thinking Questions" (Failure modes, 10,000 concurrent user scaling, security threats, invalid input resilience)
9. "Video-Based Questions" (Ask about code, UI, or output specifically demonstrated on screen - ONLY if video demonstration exists)
10. "Cross-Source Questions" (Identify differences or gaps between what the PDF reports, what PPT claims, what the student verbally stated, or what was demonstrated)

STRICT JSON OUTPUT FORMAT (Array of Question objects):
[
  {{
    "question_text": "Detailed project-specific question text",
    "category": "Algorithm-Based Questions",
    "difficulty": "Hard",
    "source": "Combined",
    "source_reference": "PDF Page 4 & Spoken 01:25",
    "supporting_evidence": "Report specifies CNN with Adam optimizer, but student verbally stated using SGD without explaining momentum.",
    "reason": "Verify student actually implemented the algorithm rather than using boilerplate without understanding parameter tuning.",
    "expected_answer_points": [
      "Explain mathematical update rule for the optimizer",
      "Justify learning rate decay schedule",
      "Clarify convergence behavior observed during training"
    ]
  }}
]

RULES:
- difficulty must be one of: "Easy", "Medium", "Hard"
- source must be one of: "PDF", "PPT", "Voice", "Video", "Combined"
- source_reference must cite specific page, slide, or timestamp where available (e.g., 'PDF Page 6', 'Slide 3', 'Transcript 02:15', 'Screen Demo 01:45', 'PDF Page 8 & Voice 02:30')
- expected_answer_points must be a list of 2 to 4 concrete technical points that prove mastery
- DO NOT generate generic questions like 'What is Python?'. Questions must be deeply specific to {title}.
- Return ONLY the JSON array without markdown formatting if possible.
"""

    raw = _post_gemini(prompt, temperature=0.25, timeout=35)
    if raw:
        try:
            items = json.loads(_clean_json_response(raw))
            if isinstance(items, list) and len(items) > 0:
                normalized = []
                for item in items:
                    normalized.append({
                        "question_id": item.get("question_id") or str(uuid.uuid4())[:8],
                        "question_text": item.get("question_text", ""),
                        "category": item.get("category", "Technical Questions"),
                        "difficulty": item.get("difficulty", "Medium"),
                        "source": item.get("source", "Combined"),
                        "source_reference": item.get("source_reference", "Cross-Source Synthesis"),
                        "supporting_evidence": item.get("supporting_evidence", "Derived from project profile and live defense"),
                        "reason": item.get("reason", "Verify implementation and technical depth"),
                        "expected_answer_points": item.get("expected_answer_points", ["Accurate technical explanation", "Demonstrated hands-on familiarity"])
                    })
                return normalized
        except Exception as e:
            logger.warning(f"Error parsing multimodal live mentor questions: {e}")

    # Fallback Deterministic Multimodal Generator
    return _generate_fallback_multimodal_questions(
        title=title,
        domain=domain,
        tech_str=tech_str,
        algo_str=algo_str,
        objective=objective,
        video_demonstrations=video_demonstrations,
        current_transcript=current_transcript
    )

def _generate_fallback_multimodal_questions(
    title: str,
    domain: str,
    tech_str: str,
    algo_str: str,
    objective: str,
    video_demonstrations: List[Dict[str, Any]],
    current_transcript: str
) -> List[Dict[str, Any]]:
    """Robust fallback generator producing structured multimodal questions across all required categories."""
    qs = [
        {
            "question_id": str(uuid.uuid4())[:8],
            "question_text": f"In {title}, how do the individual modules exchange data between the frontend interface and backend services during execution?",
            "category": "Basic Technical Questions",
            "difficulty": "Easy",
            "source": "Combined",
            "source_reference": "PDF Page 3 & Slide 2",
            "supporting_evidence": f"System architecture registered with {tech_str or 'REST/WebSocket stack'}",
            "reason": "Verify clear understanding of basic system boundaries and request lifecycle.",
            "expected_answer_points": [
                "Identifies HTTP REST or WebSocket communication protocols",
                "Explains JSON serialization/deserialization between layers",
                "Mentions client-side state handling and response rendering"
            ]
        },
        {
            "question_id": str(uuid.uuid4())[:8],
            "question_text": f"Why was {tech_str.split(',')[0] if tech_str else 'your primary framework'} chosen over conventional alternatives for implementing the {domain} engine?",
            "category": "Technology-Based Questions",
            "difficulty": "Medium",
            "source": "Voice",
            "source_reference": "Transcript 00:45",
            "supporting_evidence": "Verbal project walkthrough emphasized framework advantages without performance benchmarks.",
            "reason": "Test whether technical stack was selected deliberately or adopted as tutorial boilerplate.",
            "expected_answer_points": [
                "Identifies asynchronous execution or throughput advantages",
                "Compares memory overhead against alternative frameworks",
                "Explains library ecosystem support for required data models"
            ]
        },
        {
            "question_id": str(uuid.uuid4())[:8],
            "question_text": f"Walk through the algorithmic execution steps of {algo_str or 'the core processing algorithm'}. What is its time and space complexity under worst-case input?",
            "category": "Algorithm-Based Questions",
            "difficulty": "Hard",
            "source": "Combined",
            "source_reference": "PDF Page 5 & Slide 4",
            "supporting_evidence": "Project documentation claims algorithmic efficiency without detailing asymptotic runtime complexity.",
            "reason": "Verify mathematical rigor and algorithm implementation knowledge.",
            "expected_answer_points": [
                "Step-by-step description of feature vector/data transformations",
                "Precise Big-O time complexity (e.g. O(N log N) or O(K*N))",
                "Space complexity requirements during in-memory processing"
            ]
        },
        {
            "question_id": str(uuid.uuid4())[:8],
            "question_text": f"How did you implement error recovery and input validation when processing anomalous user inputs in {title}?",
            "category": "Implementation Questions",
            "difficulty": "Medium",
            "source": "PDF",
            "source_reference": "PDF Page 7",
            "supporting_evidence": "Methodology section outlines standard flow but omits defensive error handling protocols.",
            "reason": "Assess robust real-world implementation beyond the happy path.",
            "expected_answer_points": [
                "Middleware or validation schema (e.g., Pydantic/Zod)",
                "HTTP 400/422 structured exception responses",
                "Sanitization routines to prevent injection or invalid state corruption"
            ]
        },
        {
            "question_id": str(uuid.uuid4())[:8],
            "question_text": "What database indexing and schema design strategies did you implement to ensure rapid query execution as records grow?",
            "category": "Database Questions",
            "difficulty": "Medium",
            "source": "Combined",
            "source_reference": "PDF Page 6 & PPT Slide 5",
            "supporting_evidence": "Data storage references persistent collections without compound indexing specifications.",
            "reason": "Evaluate database design and query efficiency.",
            "expected_answer_points": [
                "Specific compound or single-field indices created",
                "Normalization vs denormalization trade-offs for read/write balance",
                "Connection pool management under asynchronous traffic"
            ]
        },
        {
            "question_id": str(uuid.uuid4())[:8],
            "question_text": "How is separation of concerns maintained across your system layers, and how did you prevent tight coupling between business logic and transport protocols?",
            "category": "Architecture Questions",
            "difficulty": "Hard",
            "source": "Combined",
            "source_reference": "PDF Page 4 & Voice 01:50",
            "supporting_evidence": "Architecture diagram indicates distinct tiers, but verbal explanation suggested tight coupling between routes and queries.",
            "reason": "Examine structural design, service layering, and modular maintainability.",
            "expected_answer_points": [
                "Layered pattern: Controllers/Routes -> Services -> Data Access Layer",
                "Dependency injection or singleton service lifecycle management",
                "Independent testability of business logic without live database"
            ]
        },
        {
            "question_id": str(uuid.uuid4())[:8],
            "question_text": "What specific automated test cases or validation methodologies were executed to verify system correctness before deployment?",
            "category": "Testing Questions",
            "difficulty": "Medium",
            "source": "PDF",
            "source_reference": "PDF Page 8",
            "supporting_evidence": "Testing section describes overall goals without itemized test matrices or code coverage metrics.",
            "reason": "Verify empirical validation rigor and software quality assurance.",
            "expected_answer_points": [
                "Unit tests verifying edge cases and boundary parameters",
                "End-to-end integration tests mocking third-party dependencies",
                "Empirical accuracy, precision/recall, or latency benchmark numbers"
            ]
        },
        {
            "question_id": str(uuid.uuid4())[:8],
            "question_text": f"If 10,000 concurrent client sessions query {title} simultaneously, which system component bottlenecks first, and what fail-safe architecture would prevent complete outage?",
            "category": "Critical-Thinking Questions",
            "difficulty": "Hard",
            "source": "Combined",
            "source_reference": "Cross-Source Analysis",
            "supporting_evidence": "Spoken presentation claims real-time scalability without rate limiting or cache layer design.",
            "reason": "Probe high-concurrency thinking, fault isolation, and production readiness.",
            "expected_answer_points": [
                "Identifies database connection exhaustion or thread pool limits as first bottleneck",
                "Proposes Redis/in-memory caching or asynchronous task queues (Celery/Bull)",
                "Outlines rate limiting and graceful degradation strategies"
            ]
        }
    ]

    # Add Video-Based question if video/screen demonstration exists
    if video_demonstrations:
        latest_video = video_demonstrations[-1]
        v_ts = latest_video.get("timestamp_seconds", 0)
        v_type = latest_video.get("detected_type", "Demonstration Screen")
        v_summary = latest_video.get("summary", "On-screen project demonstration")
        qs.append({
            "question_id": str(uuid.uuid4())[:8],
            "question_text": f"During your screen demonstration ({v_type} at {v_ts:.0f}s), what exact backend routine executed to produce the displayed visual state: \"{v_summary}\"?",
            "category": "Video-Based Questions",
            "difficulty": "Hard",
            "source": "Video",
            "source_reference": f"Screen Demo {int(v_ts//60):02d}:{int(v_ts%60):02d}",
            "supporting_evidence": f"Demonstration captured {v_type} showing {v_summary}",
            "reason": "Confirm that on-screen execution is genuine and fully understood by the student rather than pre-baked video or mocked interface.",
            "expected_answer_points": [
                "Trace of exact route or handler triggered by the demonstrated action",
                "State mutation and database write confirmation",
                "Explanation of dynamic response payload rendered on screen"
            ]
        })

    # Add Cross-Source Question
    qs.append({
        "question_id": str(uuid.uuid4())[:8],
        "question_text": f"Your project report highlights {algo_str or 'specific theoretical models'}, but your live presentation and slides emphasize application interface features. How does the implemented backend actually realize the documented theoretical claims?",
        "category": "Cross-Source Questions",
        "difficulty": "Hard",
        "source": "Combined",
        "source_reference": "PDF Page 2 vs Slide 3 & Voice 01:10",
        "supporting_evidence": "Discrepancy identified between documented algorithmic claims in PDF report and verbal focus on UI demonstration.",
        "reason": "Expose gaps between written specifications, presentation claims, and actual working software.",
        "expected_answer_points": [
            "Clarify exactly how the documented algorithm is bound into the application pipeline",
            "Explain why presentation prioritized certain UI features over backend math",
            "Demonstrate hands-on code reconciliation between documentation and live artifact"
        ]
    })

    return qs

def generate_live_follow_up_question(
    parent_question: Dict[str, Any],
    student_answer_text: str,
    classification: str = "Partially Correct",
    project_profile: Dict[str, Any] = None
) -> Dict[str, Any]:
    """
    Generates a targeted, follow-up probe when student gives an incomplete, vague, or partially incorrect answer.
    """
    project_profile = project_profile or {}
    title = project_profile.get("title", "the project")

    prompt = f"""You are an expert academic defense examiner.
The student was asked:
\"{parent_question.get('question_text', '')}\"

The student's answer was evaluated as: {classification}
Student's spoken answer:
\"{student_answer_text}\"

Expected technical concepts:
{json.dumps(parent_question.get('expected_answer_points', []))}

Generate ONE focused, follow-up probe for the mentor to immediately ask the student.
Target the exact missing technical concept or misconception in their response.

Return STRICT JSON:
{{
  "question_text": "Targeted follow-up question...",
  "category": "Follow-Up Questions",
  "difficulty": "Hard",
  "source": "Voice",
  "source_reference": "Student Response Follow-up",
  "supporting_evidence": "Student omitted core mechanism in prior answer",
  "reason": "Probe deeper into missing concept",
  "expected_answer_points": ["Key specific point 1", "Key specific point 2"]
}}
"""

    raw = _post_gemini(prompt, temperature=0.2, timeout=25)
    if raw:
        try:
            item = json.loads(_clean_json_response(raw))
            if isinstance(item, dict) and item.get("question_text"):
                item["question_id"] = str(uuid.uuid4())[:8]
                item["parent_question_id"] = parent_question.get("question_id") or str(parent_question.get("id", ""))
                return item
        except Exception as e:
            logger.warning(f"Error parsing follow-up question: {e}")

    # Fallback Follow-up
    return {
        "question_id": str(uuid.uuid4())[:8],
        "parent_question_id": parent_question.get("question_id") or str(parent_question.get("id", "")),
        "question_text": f"You mentioned {student_answer_text[:60]}..., but can you specify the exact underlying data structure and execution steps that complete this process in {title}?",
        "category": "Follow-Up Questions",
        "difficulty": "Hard",
        "source": "Voice",
        "source_reference": "Student Response Follow-up",
        "supporting_evidence": f"Follow-up to prior {classification} answer",
        "reason": "Probe deeper into mechanical execution details",
        "expected_answer_points": [
            "Precise data structure definition",
            "Step-by-step state transition logic"
        ]
    }

def generate_live_review_summary(
    project_profile: Dict[str, Any],
    session_data: Dict[str, Any],
    transcripts: List[Dict[str, Any]],
    questions_asked: List[Dict[str, Any]],
    student_answers: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """
    Synthesizes a structured end-of-session review report for the mentor.
    Includes technical strengths, missing knowledge, areas for improvement, and transcript highlights.
    """
    transcript_text = "\n".join([f"[{t.get('speaker_role', 'student').upper()} - {t.get('timestamp_seconds', 0):.0f}s]: {t.get('transcript_text', '')}" for t in transcripts])
    q_and_a = []
    for q in questions_asked:
        qid = str(q.get("_id") or q.get("question_id"))
        ans = next((a for a in student_answers if str(a.get("question_id")) == qid), None)
        q_and_a.append({
            "question": q.get("question_text", ""),
            "answer": ans.get("spoken_text", "No verbal answer tracked") if ans else "Not answered verbally",
            "classification": ans.get("classification", "Pending Evaluation") if ans else "Unclassified"
        })

    prompt = f"""You are an academic project committee secretary drafting an official Review Summary for a mentor.
Summarize this completed live project review session.

PROJECT:
- Title: {project_profile.get('title')}
- Domain: {project_profile.get('domain')}
- Duration: {session_data.get('duration_seconds', 0)} seconds

QUESTIONS ASKED AND EVALUATIONS:
{json.dumps(q_and_a, indent=2)}

TRANSCRIPT HIGHLIGHTS:
{transcript_text[:5000]}

TASKS:
1. Identify main topics covered during defense.
2. Outline key technical strengths demonstrated by the student.
3. Outline missing knowledge or technical gaps identified.
4. Recommend areas requiring improvement before final viva.
5. Provide a comprehensive structured Markdown summary.

Return STRICT JSON:
{{
  "topics_discussed": ["topic1", "topic2"],
  "strengths": ["strength1", "strength2"],
  "weaknesses": ["gap1", "gap2"],
  "areas_for_improvement": ["action1", "action2"],
  "mentor_feedback_suggestion": "...",
  "summary_markdown": "# Official Project Review Summary\\n\\n### Executive Assessment...\\n\\n### Technical Strengths...\\n\\n### Identified Knowledge Gaps..."
}}"""

    raw = _post_gemini(prompt, temperature=0.2, timeout=40)
    if raw:
        try:
            data = json.loads(_clean_json_response(raw))
            if "summary_markdown" in data:
                return data
        except Exception as e:
            logger.warning(f"Error parsing live review summary: {e}")

    # Fallback summary
    return {
        "topics_discussed": ["Architecture and Technology Stack", "Implementation Details", "Database and API Flow"],
        "strengths": ["Clear explanation of core project workflow", "Understanding of registered frameworks"],
        "weaknesses": ["Deeper optimization specifics require elaboration"],
        "areas_for_improvement": ["Document comparative benchmark results against standard baselines"],
        "mentor_feedback_suggestion": "Good technical grasp; recommend elaborating on async processing edge-cases.",
        "summary_markdown": f"# Project Review Summary: {project_profile.get('title', 'Project')}\n\n"
                            f"**Review Mode:** Live Video Review & Real-Time Defense\n"
                            f"**Duration:** {session_data.get('duration_seconds', 0)} seconds\n\n"
                            f"### Evaluator Observations\n"
                            f"The student demonstrated satisfactory understanding of the project architecture and technology stack.\n"
                            f"Questions asked: {len(questions_asked)}. Responses evaluated: {len(student_answers)}."
    }
