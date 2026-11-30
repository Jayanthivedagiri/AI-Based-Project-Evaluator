from typing import List, Dict, Any, Optional

def generate_grounded_questions(
    project_id: str,
    extracted_fields: Dict[str, Any],
    missing_areas: List[Dict[str, Any]],
    combined_text: str = "",
    source: str = "combined",
    pdf_text: str = "",
    transcript_text: str = ""
) -> List[Dict[str, Any]]:
    """
    Generates ~20 project-specific, academic review questions based on the selected source:
    - 'pdf': Questions derived exclusively from the uploaded PDF project report, focusing on
             written documentation, methodology, system architecture, dataset, mathematical modeling, and baseline metrics.
    - 'voice': Questions derived exclusively from the speech-to-text oral explanation transcript,
               focusing on spoken presentation claims, verbal defense, individual contributions, spoken nuances, and live demonstration.
    Categorized across distinct academic evaluation categories with Difficulty and Priority ratings.
    """
    import re
    source_lower = (source or "combined").strip().lower()

    # If Gemini API key is configured, try Gemini AI question generation first
    from app.config import settings
    if settings.GEMINI_API_KEY:
        try:
            from app.services.gemini_service import generate_questions_with_gemini
            source_content = (
                pdf_text if source_lower == "pdf"
                else transcript_text if source_lower == "voice"
                else (combined_text or f"{pdf_text}\n{transcript_text}")
            )
            title = extracted_fields.get("project_title", "the project") or "the project"
            domain = extracted_fields.get("domain", "Engineering") or "Engineering"
            gemini_qs = generate_questions_with_gemini(
                project_title=title,
                domain=domain,
                source_mode=source_lower,
                source_text=source_content,
                missing_areas=missing_areas,
                extracted_fields=extracted_fields
            )
            if gemini_qs and len(gemini_qs) >= 12:
                for q in gemini_qs:
                    q["project_id"] = project_id
                return gemini_qs
        except Exception:
            pass

    questions: List[Dict[str, Any]] = []

    # Determine display tag for source
    if source_lower == "pdf":
        source_tag = "PDF"
        active_content = pdf_text or combined_text
    elif source_lower == "voice":
        source_tag = "Voice"
        active_content = transcript_text or combined_text
    else:
        source_tag = "Combined"
        active_content = combined_text or f"{pdf_text}\n{transcript_text}"

    ac_lower = active_content.lower()

    # Domain, title, objective
    domain = extracted_fields.get("domain", "Engineering") or "Engineering"
    title = extracted_fields.get("project_title", "the project") or "the project"
    obj = extracted_fields.get("objective", "the project goals") or "the project goals"

    # Source-grounded algorithm detection
    algo_candidates = ["CNN", "Convolutional Neural Network", "RNN", "LSTM", "ResNet", "YOLO",
                       "Random Forest", "Support Vector Machine", "SVM", "K-Means", "Decision Tree",
                       "BERT", "Transformer", "Naïve Bayes", "Gradient Boosting", "XGBoost", "SHA-256", "Proof of Work"]
    found_algos = [a for a in algo_candidates if a.lower() in ac_lower]
    algo_list = found_algos if found_algos else extracted_fields.get("algorithms", [])
    algo = ", ".join(algo_list) if algo_list else "the chosen model/algorithm"

    # Source-grounded dataset detection
    dataset_name = extracted_fields.get("dataset", "the experimental dataset") or "the dataset"
    if "plantvillage" in ac_lower or "plant village" in ac_lower:
        dataset_name = "PlantVillage Image Dataset"
    elif "kaggle" in ac_lower:
        dataset_name = "Kaggle Benchmark Dataset"
    elif "mnist" in ac_lower:
        dataset_name = "MNIST Digit Dataset"
    elif "custom" in ac_lower or "primary data" in ac_lower or "self-collected" in ac_lower:
        dataset_name = "Primary Collected Field Dataset"

    size_match = re.search(r'(\d+[\d,]*\s*(?:images|samples|records|instances|audio files|rows))', active_content, re.IGNORECASE)
    dataset_size = size_match.group(1) if size_match else (extracted_fields.get("dataset_size", "unspecified") or "unspecified")

    # Source-grounded tech & framework detection
    tech_candidates = ["Python", "TensorFlow", "PyTorch", "Keras", "OpenCV", "Scikit-Learn",
                       "React", "Node.js", "Express", "FastAPI", "Flask", "MongoDB", "PostgreSQL", "MySQL",
                       "Docker", "Kubernetes", "AWS", "Firebase", "Arduino", "Raspberry Pi", "ESP32",
                       "Solidity", "Ethereum", "Web3.js", "Flutter", "Kotlin", "Java", "C++", "C#", "HTML5", "CSS3"]
    found_tech = [t for t in tech_candidates if t.lower() in ac_lower]
    tech_stack = ", ".join(found_tech) if found_tech else (", ".join(extracted_fields.get("technologies", [])) or "the reported tech stack")
    
    framework_candidates = ["TensorFlow", "PyTorch", "Keras", "React", "FastAPI", "Express", "Flask", "Flutter", "Django", "Node.js"]
    found_frameworks = [f for f in framework_candidates if f.lower() in ac_lower]
    frameworks = ", ".join(found_frameworks) if found_frameworks else (", ".join(extracted_fields.get("frameworks", [])) or "the chosen framework")

    # Database
    db_candidates = ["MongoDB", "PostgreSQL", "MySQL", "SQLite", "Firebase", "Redis", "Cassandra", "Oracle"]
    found_dbs = [d for d in db_candidates if d.lower() in ac_lower]
    database = ", ".join(found_dbs) if found_dbs else (extracted_fields.get("database_used", "the primary datastore") or "the database")

    # =========================================================================
    # SOURCE: PDF ONLY (Focus: Written Report, Architecture, Formal Specs)
    # =========================================================================
    if source_lower == "pdf":
        # 1. Report Problem Formulation
        questions.append({
            "project_id": project_id,
            "question": f"In your written report for '{title}', how specifically is the problem formulated in Chapter 1, and what mathematical or theoretical assumptions are outlined?",
            "category": "Project-Specific",
            "difficulty": "Basic",
            "priority": "High",
            "reason": "Evaluates alignment with the formal problem statement documented in the submitted project report.",
            "related_component": "Problem Statement",
            "source": "PDF Report (Chapter 1)",
            "asked": False
        })

        # 2. Documented Literature & Baseline Review
        questions.append({
            "project_id": project_id,
            "question": "What primary baseline papers or existing benchmark studies are cited in your report's literature survey, and what specific limitations did you identify in them?",
            "category": "Critical Thinking",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Validates depth of existing system analysis and citations in the written report.",
            "related_component": "Literature Survey",
            "source": "PDF Report (Literature Survey)",
            "asked": False
        })

        # 3. System Architecture Specification
        questions.append({
            "project_id": project_id,
            "question": f"Referencing the architecture diagram documented in your report, explain the exact data contracts and communication protocols connecting your subsystems.",
            "category": "Implementation",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Verifies architectural consistency between the documented block diagram and actual system design.",
            "related_component": "Architecture Flow",
            "source": "PDF Report (System Design)",
            "asked": False
        })

        # 4. Dataset Documentation & Collection Protocol
        questions.append({
            "project_id": project_id,
            "question": f"Your report specifies {dataset_name} (recorded size: {dataset_size}). What exact sampling method and class distribution were recorded in the documentation?",
            "category": "Methodology",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Checks rigorous reporting of dataset provenance, partition ratios, and class balancing in written text.",
            "related_component": "Dataset",
            "source": "PDF Report (Dataset Section)",
            "asked": False
        })

        # 5. Algorithmic Formulation & Equations
        questions.append({
            "project_id": project_id,
            "question": f"Explain the mathematical loss function, objective formulation, or pseudocode documented in your report for {algo}.",
            "category": "Technical",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Verifies that the mathematical formulation in the project document is understood by the author.",
            "related_component": "Algorithms",
            "source": "PDF Report (Methodology)",
            "asked": False
        })

        # 6. Preprocessing & Feature Pipeline in Documentation
        questions.append({
            "project_id": project_id,
            "question": "Walk through the sequence of preprocessing filters, normalizations, or dimensionality reduction steps detailed in your methodology chapter.",
            "category": "Methodology",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Validates documented preprocessing pipeline reproducibility from the written report.",
            "related_component": "Preprocessing",
            "source": "PDF Report (Methodology)",
            "asked": False
        })

        # 7. Database & ER Modeling in Report
        questions.append({
            "project_id": project_id,
            "question": f"What schema design, ER diagram, or indexing strategy for {database} is specified in your report to handle concurrent reads/writes?",
            "category": "Database",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Examines database architecture documentation in the report.",
            "related_component": "Data Storage",
            "source": "PDF Report (Database Schema)",
            "asked": False
        })

        # 8. Documented Hardware/Software Requirements
        questions.append({
            "project_id": project_id,
            "question": f"Your report lists specific environment requirements ({tech_stack}). What were the minimum hardware specifications required to train and run your system?",
            "category": "Technology",
            "difficulty": "Basic",
            "priority": "Low",
            "reason": "Validates system specification requirements documented in chapter 3.",
            "related_component": "System Specifications",
            "source": "PDF Report (Environment Specs)",
            "asked": False
        })

        # 9. Documented Modules & Functional Breakdown
        questions.append({
            "project_id": project_id,
            "question": "How are the functional modules enumerated in your report decoupled, and how did you prevent circular dependencies between them?",
            "category": "Implementation",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Checks modular decomposition described in the written report.",
            "related_component": "Modular Design",
            "source": "PDF Report (Module Specifications)",
            "asked": False
        })

        # 10. Documented Experimental Results & Tables
        questions.append({
            "project_id": project_id,
            "question": "In the Results chapter of your report, what exact baseline metrics (confusion matrix, loss curves, latency tables) support your claimed performance?",
            "category": "Testing & Validation",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Evaluates documented empirical evidence and result tables in the report.",
            "related_component": "Results & Evaluation",
            "source": "PDF Report (Results & Discussion)",
            "asked": False
        })

        # 11. Statistical Significance & Metric Choices
        questions.append({
            "project_id": project_id,
            "question": "Why did your written report emphasize the chosen evaluation metrics, and did you conduct multiple test runs or cross-validation to report mean variances?",
            "category": "Critical Thinking",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Probes statistical validity of findings presented in the document.",
            "related_component": "Evaluation Metrics",
            "source": "PDF Report (Metrics Section)",
            "asked": False
        })

        # 12. Security & Verification in Report
        questions.append({
            "project_id": project_id,
            "question": "What vulnerability testing, authentication guards, or threat models are formally documented in the security or testing section of your report?",
            "category": "Security",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Evaluates security specifications described in the report.",
            "related_component": "Security Architecture",
            "source": "PDF Report (Testing & Security)",
            "asked": False
        })

        # 13. Testing Methodologies Documented
        questions.append({
            "project_id": project_id,
            "question": "What test cases, unit testing frameworks, and integration suites are tabulated in Chapter 5 of your project report?",
            "category": "Testing & Validation",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Verifies execution of formal test case matrices documented in the report.",
            "related_component": "Test Cases",
            "source": "PDF Report (Testing Chapter)",
            "asked": False
        })

        # 14. Documented Limitations & Scope Bounds
        questions.append({
            "project_id": project_id,
            "question": "Your report concludes with specific system constraints. Under what environmental or operational conditions is your proposed system documented to degrade?",
            "category": "Weakness/Clarification",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Tests critical comprehension of documented limitations in the report.",
            "related_component": "Limitations",
            "source": "PDF Report (Limitations Chapter)",
            "asked": False
        })

        # 15. Documented Future Enhancements
        questions.append({
            "project_id": project_id,
            "question": "What concrete technical enhancements are outlined in your Future Scope section, and what architectural changes would they require?",
            "category": "Critical Thinking",
            "difficulty": "Basic",
            "priority": "Low",
            "reason": "Examines forward roadmap documented in the conclusion.",
            "related_component": "Future Scope",
            "source": "PDF Report (Conclusion & Future Scope)",
            "asked": False
        })

        # 16. Code Architecture & Design Patterns
        questions.append({
            "project_id": project_id,
            "question": f"Which design patterns (e.g., MVC, Repository, Singleton, Pipeline) are applied across the codebase described in the implementation chapter?",
            "category": "Implementation",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Evaluates software design principles documented in the implementation section.",
            "related_component": "Design Patterns",
            "source": "PDF Report (Implementation)",
            "asked": False
        })

        # 17. Hyperparameter Tuning Documented
        questions.append({
            "project_id": project_id,
            "question": f"What hyperparameter tuning strategy (GridSearch, RandomSearch, Bayesian Optimization) was documented for {algo} in your experimental setup?",
            "category": "Technical",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Checks hyperparameter tuning methodology from report.",
            "related_component": "Hyperparameter Optimization",
            "source": "PDF Report (Experimental Setup)",
            "asked": False
        })

        # 18. API Contract & Integration Specs
        questions.append({
            "project_id": project_id,
            "question": "What RESTful or GraphQL endpoints and payload contracts are documented in your interface specifications?",
            "category": "Technical",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Validates API endpoint documentation and request/response specifications.",
            "related_component": "API Design",
            "source": "PDF Report (Interface Specs)",
            "asked": False
        })

        # 19. Scalability Analysis in Documentation
        questions.append({
            "project_id": project_id,
            "question": "Does the report provide a theoretical computational complexity analysis (Big-O time and space) for your primary algorithms?",
            "category": "Problem-Solving",
            "difficulty": "Advanced",
            "priority": "Medium",
            "reason": "Assesses formal asymptotic complexity documentation in the written report.",
            "related_component": "Algorithm Complexity",
            "source": "PDF Report (Complexity Analysis)",
            "asked": False
        })

        # 20. Academic Viva Defense
        questions.append({
            "project_id": project_id,
            "question": f"From a thesis review perspective, how does your documented approach for {title} advance beyond standard textbook implementations?",
            "category": "Project-Specific",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Evaluates academic novelty and overall thesis rigor from written submission.",
            "related_component": "Academic Rigor",
            "source": "PDF Report (Overall Thesis)",
            "asked": False
        })

    # =========================================================================
    # SOURCE: VOICE ONLY (Focus: Spoken Defense, Oral Claims, Verbal Clarity)
    # =========================================================================
    elif source_lower == "voice":
        # 1. Spoken Presentation Opening
        questions.append({
            "project_id": project_id,
            "question": f"In your oral presentation of '{title}', you introduced the core motivation. Can you re-explain the single most critical problem you verbally emphasized?",
            "category": "Common",
            "difficulty": "Basic",
            "priority": "High",
            "reason": "Evaluates verbal problem articulation from student oral presentation.",
            "related_component": "Oral Presentation Opening",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 2. Oral Workflow Explanation
        questions.append({
            "project_id": project_id,
            "question": "During your voice explanation, you summarized how the system executes end-to-end. Can you walk through the exact pipeline steps you stated verbally?",
            "category": "Project-Specific",
            "difficulty": "Basic",
            "priority": "High",
            "reason": "Checks verbal clarity regarding system flow and pipeline execution.",
            "related_component": "Spoken System Walkthrough",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 3. Individual Contribution in Defense
        questions.append({
            "project_id": project_id,
            "question": "In your audio presentation, you described the modules implemented. Which specific module did you individually design and code from scratch?",
            "category": "Common",
            "difficulty": "Basic",
            "priority": "High",
            "reason": "Establishes student authorship from oral defense statements.",
            "related_component": "Individual Authorship",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 4. Spoken Algorithm Claims
        questions.append({
            "project_id": project_id,
            "question": f"You verbally mentioned using {algo}. What were the exact parameters, layers, or configurations you configured during your oral demonstration?",
            "category": "Technical",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Tests depth of algorithmic understanding based on student's spoken claims.",
            "related_component": "Algorithms",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 5. Spoken Accuracy & Metric Claims
        questions.append({
            "project_id": project_id,
            "question": "In your oral explanation, what exact performance percentage or benchmark result did you claim, and on how many live test samples was that verified?",
            "category": "Testing & Validation",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Probes accuracy numbers and metrics asserted verbally in the recording.",
            "related_component": "Spoken Metrics",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 6. Spoken Dataset Description
        questions.append({
            "project_id": project_id,
            "question": "During your voice recording, you described where your training data came from. Did you personally curate any live data or rely entirely on external downloads?",
            "category": "Methodology",
            "difficulty": "Basic",
            "priority": "Medium",
            "reason": "Clarifies dataset origin assertions made during verbal presentation.",
            "related_component": "Dataset Origin",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 7. Live Demonstration Obstacles
        questions.append({
            "project_id": project_id,
            "question": "What unexpected bug, execution error, or runtime bottleneck did you encounter while recording your presentation or demonstrating the software?",
            "category": "Problem-Solving",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Assesses real hands-on debugging experience beyond scripted presentation.",
            "related_component": "Debugging Experience",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 8. Framework Choice Justification (Spoken)
        questions.append({
            "project_id": project_id,
            "question": f"You verbally highlighted {frameworks}. Why did you personally prefer this library over common alternatives when implementing the project?",
            "category": "Technology",
            "difficulty": "Basic",
            "priority": "Medium",
            "reason": "Tests verbal justification for technical tools mentioned in speech.",
            "related_component": "Technology Choices",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 9. Spoken Edge Case Handling
        questions.append({
            "project_id": project_id,
            "question": "In your audio presentation, you discussed real-world usability. What happens if a user provides erroneous or blank input during live operation?",
            "category": "Problem-Solving",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Tests defensive coding awareness relative to spoken capabilities.",
            "related_component": "Edge Cases",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 10. Database Interaction Described Verbally
        questions.append({
            "project_id": project_id,
            "question": f"You mentioned {database} during your defense. How does your backend handle session authentication and data persistence in real time?",
            "category": "Database",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Validates database workflow verbally described by the student.",
            "related_component": "Data Persistence",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 11. Spoken Future Roadmap
        questions.append({
            "project_id": project_id,
            "question": "Towards the end of your recording, you stated future plans (e.g., mobile apps, edge devices, cloud scaling). What is the first concrete step required to achieve that?",
            "category": "Critical Thinking",
            "difficulty": "Basic",
            "priority": "Low",
            "reason": "Explores student technical roadmap articulated in oral conclusion.",
            "related_component": "Future Scope",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 12. Code Organization Defended Orally
        questions.append({
            "project_id": project_id,
            "question": "If you open your source code editor right now, where is the main entry point and how are the business logic and API routes organized?",
            "category": "Implementation",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Verifies that the speaker possesses direct code familiarity.",
            "related_component": "Code Structure",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 13. Spoken Deployment Architecture
        questions.append({
            "project_id": project_id,
            "question": "In your audio recording, is the system running on local localhost or deployed onto a remote cloud server? How does an external client access it?",
            "category": "Deployment",
            "difficulty": "Basic",
            "priority": "Medium",
            "reason": "Checks clarity on deployment status mentioned in oral defense.",
            "related_component": "Deployment Status",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 14. Spoken Trade-offs & Limitations
        questions.append({
            "project_id": project_id,
            "question": "Did you verbally discuss any limitations or scenarios where your model makes incorrect predictions? Why do those misclassifications occur?",
            "category": "Critical Thinking",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Tests student self-critique based on presentation remarks.",
            "related_component": "Limitations",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 15. Real-Time Latency & Spoken Performance
        questions.append({
            "project_id": project_id,
            "question": "What is the measured inference latency or page-load turnaround time that you observed during your project execution?",
            "category": "Scalability",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Validates real-time performance claims made during speech.",
            "related_component": "System Latency",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 16. Verbal Terminology Defense
        questions.append({
            "project_id": project_id,
            "question": f"You used technical terms like '{algo}' in your presentation. Can you explain the core mechanism in simple terms without reading from notes?",
            "category": "Technical",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Tests spontaneous conceptual understanding without reliance on slides.",
            "related_component": "Conceptual Understanding",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 17. Security Discussion in Speech
        questions.append({
            "project_id": project_id,
            "question": "Did you implement any password hashing, token validation, or input sanitization in the features you presented verbally?",
            "category": "Security",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Probes security safeguards mentioned in spoken review.",
            "related_component": "Security Safeguards",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 18. Collaborative Team Dynamics
        questions.append({
            "project_id": project_id,
            "question": "How did you manage version control, Git branching, and merge conflicts during the team development of this project?",
            "category": "Implementation",
            "difficulty": "Basic",
            "priority": "Low",
            "reason": "Verifies collaborative workflow referenced in presentation.",
            "related_component": "Team Workflow",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 19. Spoken Comparative Analysis
        questions.append({
            "project_id": project_id,
            "question": "In your speech, why did you argue that your proposed system is better than manual or existing software currently used in colleges or industry?",
            "category": "Critical Thinking",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Evaluates verbal value proposition and competitive advantage claims.",
            "related_component": "Value Proposition",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

        # 20. Spoken Defense Summary
        questions.append({
            "project_id": project_id,
            "question": f"If this review committee could only test one core feature from your oral presentation right now, which feature best demonstrates your technical capability?",
            "category": "Project-Specific",
            "difficulty": "Basic",
            "priority": "High",
            "reason": "Evaluates student confidence and feature ownership in live defense.",
            "related_component": "Core Feature Defense",
            "source": "Voice Recording / Transcript",
            "asked": False
        })

    # =========================================================================
    # SOURCE: COMBINED (Cross-modal Synthesis: PDF + Voice + Extracted Fields)
    # =========================================================================
    else:
        # Incorporate identified missing gaps first (High Priority)
        for area in missing_areas:
            item = area.get("item", "")
            if "Dataset Size" in item:
                questions.append({
                    "project_id": project_id,
                    "question": "How many total samples, records, or images are present in your dataset, and how were they partitioned across classes?",
                    "category": "Weakness/Clarification",
                    "difficulty": "Basic",
                    "priority": "High",
                    "reason": "Dataset size was identified as missing or unspecified in the submitted materials.",
                    "related_component": "Dataset",
                    "source": "Missing Information Analysis",
                    "asked": False
                })
            elif "Train / Test Split" in item:
                questions.append({
                    "project_id": project_id,
                    "question": "What precise percentage or ratio did you use to split your data into training, validation, and testing partitions, and how did you prevent data leakage?",
                    "category": "Methodology",
                    "difficulty": "Intermediate",
                    "priority": "High",
                    "reason": "Train/test partitioning was not specified in the project document.",
                    "related_component": "Methodology / Validation",
                    "source": "Missing Information Analysis",
                    "asked": False
                })
            elif "Overfitting" in item:
                questions.append({
                    "project_id": project_id,
                    "question": "What specific regularization, dropout, early stopping, or cross-validation techniques did you apply to verify the model is not overfitting?",
                    "category": "Weakness/Clarification",
                    "difficulty": "Advanced",
                    "priority": "High",
                    "reason": "Overfitting prevention mechanisms were not clearly explained.",
                    "related_component": "Algorithm / Model Training",
                    "source": "Missing Information Analysis",
                    "asked": False
                })
            elif "Evaluation Metrics" in item:
                questions.append({
                    "project_id": project_id,
                    "question": "How did you quantitatively evaluate your system performance, and why is accuracy alone insufficient without precision, recall, and F1-score?",
                    "category": "Methodology",
                    "difficulty": "Intermediate",
                    "priority": "High",
                    "reason": "Formal evaluation metrics were omitted or unclear in the project presentation.",
                    "related_component": "Results & Evaluation",
                    "source": "Missing Information Analysis",
                    "asked": False
                })
            elif "Security" in item:
                questions.append({
                    "project_id": project_id,
                    "question": "What authentication, authorization, or encryption mechanisms protect user endpoints and data against tampering or unauthorized access?",
                    "category": "Technical",
                    "difficulty": "Advanced",
                    "priority": "High",
                    "reason": "Authentication and backend security protocols are not detailed.",
                    "related_component": "Architecture / Security",
                    "source": "Missing Information Analysis",
                    "asked": False
                })
            elif "Comparative Analysis" in item:
                questions.append({
                    "project_id": project_id,
                    "question": "What quantitative baseline or existing research benchmark did you compare your results against to substantiate your claimed improvements?",
                    "category": "Critical Thinking",
                    "difficulty": "Advanced",
                    "priority": "High",
                    "reason": "Comparative benchmarks against existing systems were not provided in the report.",
                    "related_component": "Results & Validation",
                    "source": "Missing Information Analysis",
                    "asked": False
                })

        # Core Combined Academic Viva Questions
        questions.append({
            "project_id": project_id,
            "question": f"Can you summarize the primary real-world problem your project '{title}' addresses and explain why existing traditional systems are inadequate?",
            "category": "Common",
            "difficulty": "Basic",
            "priority": "Medium",
            "reason": "Verifies foundational understanding of problem context and student project scope.",
            "related_component": "Problem Statement",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        questions.append({
            "project_id": project_id,
            "question": f"What was your individual contribution versus your team members or existing open-source libraries in building {title}?",
            "category": "Common",
            "difficulty": "Basic",
            "priority": "High",
            "reason": "Evaluator check to establish individual student authorship and technical contributions.",
            "related_component": "Project Management",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        questions.append({
            "project_id": project_id,
            "question": f"Walk through the end-to-end data flow of {title} from the user's initial interaction to the final inference or persistent storage.",
            "category": "Project-Specific",
            "difficulty": "Basic",
            "priority": "High",
            "reason": "Assesses student clarity on overall system modular flow and data pipeline across report and presentation.",
            "related_component": "Architecture Flow",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        if "cnn" in algo.lower() or "convolutional" in algo.lower():
            questions.append({
                "project_id": project_id,
                "question": f"Why did you choose CNN for this project instead of standard machine learning or alternative vision models?",
                "category": "Technical",
                "difficulty": "Intermediate",
                "priority": "High",
                "reason": "Evaluates architectural suitability and rationale for using Convolutional Neural Networks.",
                "related_component": "Algorithms",
                "source": "Combined Synthesis (PDF + Voice)",
                "asked": False
            })
            questions.append({
                "project_id": project_id,
                "question": "How did you preprocess your dataset before feeding it into your CNN layers (e.g. normalization, resizing, or augmentation)?",
                "category": "Methodology",
                "difficulty": "Intermediate",
                "priority": "High",
                "reason": "Validates data pipeline readiness and feature engineering for deep neural networks.",
                "related_component": "Preprocessing",
                "source": "Combined Synthesis (PDF + Voice)",
                "asked": False
            })
        else:
            questions.append({
                "project_id": project_id,
                "question": f"Why did you specifically select {algo} for this application rather than standard alternative algorithms in the {domain} domain?",
                "category": "Technical",
                "difficulty": "Intermediate",
                "priority": "High",
                "reason": f"Evaluates algorithmic rationale and theoretical grounding for {algo}.",
                "related_component": "Algorithms",
                "source": "Combined Synthesis (PDF + Voice)",
                "asked": False
            })

        questions.append({
            "project_id": project_id,
            "question": f"How is your code structured into modules or layers, and how does your backend communicate with the frontend/client applications?",
            "category": "Implementation",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Validates modular software engineering practices and API contract design.",
            "related_component": "Modules & Implementation",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        questions.append({
            "project_id": project_id,
            "question": f"What led you to choose {frameworks} and {tech_stack} over other industry stacks for developing this system?",
            "category": "Technology",
            "difficulty": "Basic",
            "priority": "Medium",
            "reason": "Tests student justification for tooling and dependencies chosen.",
            "related_component": "Technology Stack",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        if "mongodb" in database.lower():
            db_q = "Why did you choose MongoDB instead of a relational SQL database for your project, and what exact collections and schemas did you design?"
            db_reason = "MongoDB was specified, but justification for NoSQL vs SQL and collection schema design requires student defense."
        elif any(sql in database.lower() for sql in ["mysql", "postgresql", "sqlite", "sql"]):
            db_q = f"Why did you choose a relational SQL database ({database}) instead of NoSQL, and how did you normalize your tables?"
            db_reason = f"Relational database ({database}) was chosen; student must justify relational schema design and normalization."
        else:
            db_q = f"Explain the schema and data model designed for {database}. Did you encounter any data redundancy or query performance bottlenecks?"
            db_reason = "Evaluates database schema design, indexing, and data persistence choices."

        questions.append({
            "project_id": project_id,
            "question": db_q,
            "category": "Database",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": db_reason,
            "related_component": "Data Storage",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        questions.append({
            "project_id": project_id,
            "question": "What happens if a user submits noisy, corrupted, or out-of-distribution input to your pipeline? How does your system handle edge cases gracefully?",
            "category": "Problem-Solving",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Validates system resilience, defensive programming, and exception handling.",
            "related_component": "Methodology",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        questions.append({
            "project_id": project_id,
            "question": "What are the most significant technical limitations or trade-offs in your design, and under what conditions does your approach fail?",
            "category": "Critical Thinking",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Evaluates student self-awareness, critical analysis, and honest assessment of project scope.",
            "related_component": "Limitations",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        questions.append({
            "project_id": project_id,
            "question": "If you had an additional two months and production cloud budget, what fundamental architectural component would you re-engineer and why?",
            "category": "Critical Thinking",
            "difficulty": "Intermediate",
            "priority": "Low",
            "reason": "Tests vision for future extensibility and architectural maturity.",
            "related_component": "Future Scope",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        questions.append({
            "project_id": project_id,
            "question": f"What testing methodologies (unit tests, integration tests, or API mock testing) did you implement to verify code reliability for {title}?",
            "category": "Testing & Validation",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Verifies code verification rigor, test coverage, and automated validation.",
            "related_component": "Testing Strategy",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        questions.append({
            "project_id": project_id,
            "question": "If 10,000 concurrent users or requests hit your system simultaneously, which specific bottleneck crashes first?",
            "category": "Scalability",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Evaluates understanding of concurrency, asynchronous execution, and horizontal scaling limits.",
            "related_component": "Performance & Scalability",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        questions.append({
            "project_id": project_id,
            "question": "How are sensitive credentials, API keys, and user session tokens safeguarded throughout your project lifecycle?",
            "category": "Security",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Assesses security hygiene, credential management, and vulnerability prevention.",
            "related_component": "Security Architecture",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

        questions.append({
            "project_id": project_id,
            "question": f"From a Computer Science Engineering perspective, what is the core novel engineering challenge or scientific insight solved by {title}?",
            "category": "Project-Specific",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Academic viva question assessing fundamental engineering innovation versus simple assembly of off-the-shelf tutorials.",
            "related_component": "Novelty & Scope",
            "source": "Combined Synthesis (PDF + Voice)",
            "asked": False
        })

    # Ensure all questions have a standardized source label and valid project_id
    for q in questions:
        q["project_id"] = project_id
        if "source" not in q or not q["source"]:
            q["source"] = source_tag

    return questions
