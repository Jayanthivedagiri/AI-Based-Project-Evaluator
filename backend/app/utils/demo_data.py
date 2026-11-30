from datetime import datetime
from bson import ObjectId
from app.auth.security import get_password_hash

async def seed_initial_demo_data(db):
    """
    Seeds default users, review sessions, and 5 realistic student projects
    with comprehensive PDF reports, PPT slides, Audio transcripts, extracted
    components, missing areas, questions, and consistency discrepancies.
    """
    # 1. Ensure Default Evaluator and Admin
    evaluator_user = await db.users.find_one({"email": "evaluator@university.edu"})
    if not evaluator_user:
        evaluator_id = ObjectId()
        evaluator_user = {
            "_id": evaluator_id,
            "name": "Dr. V. Ramanathan (Senior Evaluator)",
            "email": "evaluator@university.edu",
            "password_hash": get_password_hash("evaluator123"),
            "role": "evaluator",
            "department": "Computer Science and Engineering",
            "created_at": datetime.utcnow()
        }
        await db.users.insert_one(evaluator_user)
    else:
        evaluator_id = evaluator_user["_id"]

    admin_user = await db.users.find_one({"email": "admin@university.edu"})
    if not admin_user:
        admin_user = {
            "_id": ObjectId(),
            "name": "Prof. S. Meenakshi (Review Committee Chair)",
            "email": "admin@university.edu",
            "password_hash": get_password_hash("admin123"),
            "role": "admin",
            "department": "Academic Review Committee",
            "created_at": datetime.utcnow()
        }
        await db.users.insert_one(admin_user)

    student_user = await db.users.find_one({"email": "student@university.edu"})
    if not student_user:
        student_user = {
            "_id": ObjectId(),
            "name": "Aarav Sharma (Final Year Student)",
            "email": "student@university.edu",
            "password_hash": get_password_hash("student123"),
            "role": "student",
            "department": "Computer Science and Engineering",
            "register_number": "717821F101",
            "year": "IV",
            "created_at": datetime.utcnow()
        }
        await db.users.insert_one(student_user)

    mentor_user = await db.users.find_one({"email": "mentor@university.edu"})
    if not mentor_user:
        mentor_user = {
            "_id": ObjectId(),
            "name": "Dr. K. Senthil Kumar (Project Mentor)",
            "email": "mentor@university.edu",
            "password_hash": get_password_hash("mentor123"),
            "role": "evaluator",
            "department": "Computer Science and Engineering",
            "created_at": datetime.utcnow()
        }
        await db.users.insert_one(mentor_user)

    # 2. Ensure Default Review Session
    session = await db.review_sessions.find_one({"name": "Internal Project Review — Phase 1"})
    if not session:
        session_id = ObjectId()
        session = {
            "_id": session_id,
            "name": "Internal Project Review — Phase 1",
            "department": "Computer Science & Engineering",
            "date": "2026-09-22",
            "description": "Final Year Major Project Evaluation Phase 1 (Literature, Architecture & Preliminary Results)",
            "status": "Active",
            "created_at": datetime.utcnow()
        }
        await db.review_sessions.insert_one(session)
    else:
        session_id = session["_id"]

    # Check if projects already seeded
    count = await db.projects.count_documents({})
    if count > 0:
        return

    # 3. Seed Flagship Project 1: AI-Based Plant Disease Detection
    p1_id = ObjectId()
    p1 = {
        "_id": p1_id,
        "title": "AI-Based Plant Disease Detection",
        "domain": "AI / Computer Vision",
        "project_type": "Team",
        "mentor_name": "Dr. K. Senthil Kumar",
        "session_id": str(session_id),
        "status": "Completed",
        "review_status": "In Progress",
        "evaluator_id": str(evaluator_id),
        "student": {
            "name": "Arun Kumar & Priya M.",
            "register_number": "711221104012",
            "department": "Computer Science & Engineering",
            "year": "IV",
            "section": "A",
            "email": "arun.p1@student.edu"
        },
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    await db.projects.insert_one(p1)

    # Project 1 Files
    p1_pdf = {
        "_id": ObjectId(),
        "project_id": str(p1_id),
        "file_type": "pdf",
        "original_filename": "Plant_Disease_Detection_Final_Report.pdf",
        "file_size": 2489120,
        "processing_status": "Processed",
        "extracted_text": """
PROJECT REPORT: AI-BASED PLANT DISEASE DETECTION USING DEEP LEARNING
CHAPTER 1: INTRODUCTION
Agriculture accounts for substantial economic productivity. Plant leaf infections result in over 20% annual yield degradation. Manual plant pathology inspection requires expert agronomists, which is cost-prohibitive for smallholders.
CHAPTER 2: PROPOSED ARCHITECTURE
We developed a Convolutional Neural Network (CNN) pipeline implemented in Python with TensorFlow and Keras. Leaf images undergo resizing to 224x224 pixels and min-max normalization. Feature maps are extracted via 4 convolutional layers followed by max pooling and dense classification.
CHAPTER 3: EXPERIMENTAL RESULTS
Our CNN model was trained across 50 epochs using Adam optimizer. The final model achieved a test accuracy of 92.4% on leaf test subsets.
LIMITATIONS:
Lighting variations in unconstrained outdoor environments may influence prediction confidence.
        """,
        "created_at": datetime.utcnow()
    }
    await db.project_files.insert_one(p1_pdf)

    p1_ppt = {
        "_id": ObjectId(),
        "project_id": str(p1_id),
        "file_type": "ppt",
        "original_filename": "Plant_Disease_Presentation_Slides.pptx",
        "file_size": 1820400,
        "processing_status": "Processed",
        "extracted_text": """
Slide 1: AI-Based Plant Disease Detection | Department of CSE
Slide 2: Motivation - Early crop blight diagnosis saves harvest yield.
Slide 3: Tech Stack - Python, TensorFlow, OpenCV, FastAPI web UI.
Slide 4: Deep Learning Pipeline - Leaf Image -> Normalization -> CNN Layers -> Softmax Class Output.
Slide 5: Performance - Achieved 92.4% test accuracy.
Slide 6: Conclusion & Future Scope - Mobile app deployment with drone capture.
        """,
        "created_at": datetime.utcnow()
    }
    await db.project_files.insert_one(p1_ppt)

    p1_audio = {
        "_id": ObjectId(),
        "project_id": str(p1_id),
        "file_type": "audio",
        "original_filename": "Arun_Presentation_Audio_Recording.mp3",
        "file_size": 3950000,
        "processing_status": "Processed",
        "extracted_text": "Respected evaluators, today we present our plant disease detector. We built a CNN image model. During our laboratory test run, we observed around 85% validation accuracy. We collected leaves from nearby farms and trained our network.",
        "created_at": datetime.utcnow()
    }
    await db.project_files.insert_one(p1_audio)

    # Transcript with discrepancy
    await db.transcripts.insert_one({
        "_id": ObjectId(),
        "project_id": str(p1_id),
        "file_id": str(p1_audio["_id"]),
        "transcript_text": "Good morning respected evaluators. Today our team Arun and Priya are presenting AI-Based Plant Disease Detection. Farmers face difficulty identifying fungal pathogens early. We implemented a deep Convolutional Neural Network using Python and TensorFlow. In our testing phase, our model achieved roughly 85% accuracy on field samples. The dataset was collected directly from open gardens and internet images. We are ready to answer your questions.",
        "language": "English",
        "confidence": 0.96,
        "timestamps": [
            {"start": "00:00", "end": "00:30", "text": "Good morning respected evaluators. Today our team Arun and Priya are presenting AI-Based Plant Disease Detection."},
            {"start": "00:31", "end": "01:10", "text": "Farmers face difficulty identifying fungal pathogens early. We implemented a deep Convolutional Neural Network using Python and TensorFlow."},
            {"start": "01:11", "end": "01:55", "text": "In our testing phase, our model achieved roughly 85% accuracy on field samples."},
            {"start": "01:56", "end": "02:30", "text": "The dataset was collected directly from open gardens and internet images. We are ready to answer your questions."}
        ],
        "created_at": datetime.utcnow()
    })

    # Analysis for Project 1
    await db.project_analysis.insert_one({
        "_id": ObjectId(),
        "project_id": str(p1_id),
        "project_title": "AI-Based Plant Disease Detection",
        "domain": "AI / Computer Vision",
        "problem_statement": "Detect plant leaf diseases automatically and promptly to minimize agricultural harvest loss.",
        "objective": "Classify plant fungal and bacterial diseases from leaf images using a Convolutional Neural Network (CNN).",
        "existing_system": "Manual biological inspection by visiting agronomists, which is slow, expensive, and impractical for smallholders.",
        "proposed_system": "Automated computer vision classification pipeline using deep learning CNN to diagnose plant diseases within seconds.",
        "technologies": ["Python", "TensorFlow", "Keras", "OpenCV", "FastAPI"],
        "programming_languages": ["Python"],
        "frameworks": ["TensorFlow", "Keras", "FastAPI"],
        "architecture": "Leaf Image Capture → Preprocessing & Resizing (224x224) → 4-Layer CNN Feature Extractor → Fully Connected Classifier → Diagnostic Output",
        "modules": ["Image Ingestion & Preprocessing", "CNN Inference Engine", "Evaluator Web Dashboard"],
        "algorithms": ["Convolutional Neural Network (CNN)", "Adam Optimizer", "Softmax Activation"],
        "dataset": "Plant disease leaf image collection",
        "dataset_size": "Not Mentioned",
        "methodology": "Leaf collection → Resizing to 224x224 & Min-Max Normalization → 50 Epochs CNN Training → Validation Testing",
        "implementation": "Functional software prototype using Python and TensorFlow.",
        "results": "Report documents 92.4% test accuracy (Oral presentation mentioned 85%).",
        "evaluation_metrics": ["Accuracy", "Categorical Cross-Entropy Loss"],
        "limitations": [
            "Outdoor ambient lighting fluctuations and complex backgrounds decrease detection confidence.",
            "Requires smartphone camera resolution and stable connectivity."
        ],
        "future_scope": [
            "Edge inference deployment on microcontrollers and IoT drones.",
            "Multilingual disease treatment advisory for vernacular farmers."
        ],
        "summary": """## Project Overview
**Title:** AI-Based Plant Disease Detection
**Domain:** Artificial Intelligence / Computer Vision
**Problem:** Automatic identification of plant leaf diseases from leaf images.
**Objective:** Classify plant diseases using image classification.
**Technologies:** Python, TensorFlow, OpenCV
**Algorithm:** CNN (Convolutional Neural Network)
**Dataset:** Plant disease image dataset
**Methodology:** Image preprocessing → CNN → Softmax Classification
**Output:** Predicted plant disease and treatment suggestion""",
        "analysis_status": "Completed",
        "created_at": datetime.utcnow()
    })

    # Missing Areas for Project 1
    missing_items = [
        {
            "_id": ObjectId(),
            "project_id": str(p1_id),
            "category": "Dataset",
            "item": "Dataset Size Not Mentioned",
            "description": "The exact number of leaf images and per-class distribution are not specified anywhere in the report or slides.",
            "severity": "High",
            "source": "Project Report",
            "status": "Open"
        },
        {
            "_id": ObjectId(),
            "project_id": str(p1_id),
            "category": "Methodology",
            "item": "Train / Test Split Ratio Not Mentioned",
            "description": "The proportion of data allocated for training, validation, and testing (e.g. 80:20 or 70:30) is omitted.",
            "severity": "High",
            "source": "Project Report",
            "status": "Open"
        },
        {
            "_id": ObjectId(),
            "project_id": str(p1_id),
            "category": "Algorithm",
            "item": "Overfitting Handling Not Explained",
            "description": "Techniques to prevent overfitting (such as Dropout layers, Data Augmentation, or Early Stopping) are not discussed.",
            "severity": "Medium",
            "source": "Project Report",
            "status": "Open"
        },
        {
            "_id": ObjectId(),
            "project_id": str(p1_id),
            "category": "Limitations",
            "item": "Field Environmental Constraints Not Explored",
            "description": "Performance degradation under non-uniform sunlight, dew on leaves, and camera motion blur is not analyzed.",
            "severity": "Low",
            "source": "Project Report",
            "status": "Open"
        }
    ]
    await db.missing_areas.insert_many(missing_items)

    # Questions for Project 1
    q_items = [
        {
            "_id": ObjectId(),
            "project_id": str(p1_id),
            "question": "How many total images were in your dataset, and how many distinct plant disease classes did you classify?",
            "category": "Technical",
            "difficulty": "Basic",
            "priority": "High",
            "reason": "Dataset size was not mentioned in the report or presentation.",
            "related_component": "Dataset",
            "source": "Missing Information Analysis",
            "asked": False
        },
        {
            "_id": ObjectId(),
            "project_id": str(p1_id),
            "question": "What train/validation/test split ratio did you use, and did you apply data augmentation to balance underrepresented disease classes?",
            "category": "Technical",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Train/test split ratio is omitted from methodology.",
            "related_component": "Methodology",
            "source": "Missing Information Analysis",
            "asked": False
        },
        {
            "_id": ObjectId(),
            "project_id": str(p1_id),
            "question": "Why did you choose a custom CNN architecture instead of leveraging pretrained Transfer Learning architectures like MobileNetV2 or ResNet-50?",
            "category": "Technical",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": "Architectural selection rationale between custom CNN vs transfer learning.",
            "related_component": "Algorithms",
            "source": "Extracted Algorithms",
            "asked": False
        },
        {
            "_id": ObjectId(),
            "project_id": str(p1_id),
            "question": "How did you monitor and prevent overfitting during the 50 training epochs? Did you incorporate Dropout or Early Stopping?",
            "category": "Analytical",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Overfitting prevention is not explained in the report.",
            "related_component": "Model Training",
            "source": "Missing Information Analysis",
            "asked": False
        },
        {
            "_id": ObjectId(),
            "project_id": str(p1_id),
            "question": "How does your system perform when presented with an image containing multiple overlapping leaves or background soil clutter?",
            "category": "Application",
            "difficulty": "Intermediate",
            "priority": "Medium",
            "reason": "Tests system robustness in non-laboratory farm settings.",
            "related_component": "Limitations",
            "source": "System Robustness",
            "asked": False
        },
        {
            "_id": ObjectId(),
            "project_id": str(p1_id),
            "question": "What is the primary technical limitation of your current implementation that would prevent an immediate field rollout to local farmers?",
            "category": "Critical",
            "difficulty": "Advanced",
            "priority": "High",
            "reason": "Assesses student's critical evaluation of practical deployment challenges.",
            "related_component": "Limitations",
            "source": "System Limitations",
            "asked": False
        }
    ]
    await db.questions.insert_many(q_items)

    # Consistency check for Project 1 (Accuracy discrepancy: 92.4% vs 85%)
    await db.consistency_checks.insert_one({
        "_id": ObjectId(),
        "project_id": str(p1_id),
        "source_a": "Project Document & PPT: 92.4% accuracy",
        "source_b": "Audio Presentation Transcript: 85% accuracy",
        "issue_type": "Quantitative Accuracy Discrepancy",
        "description": "The reported accuracy differs between the oral presentation (85%) and the written project report (92.4%).",
        "evidence": "Report states: 'final model achieved a test accuracy of 92.4%' whereas oral audio states: 'achieved roughly 85% accuracy on field samples'.",
        "severity": "High",
        "verification_question": "Can you clarify the difference between the 85% accuracy mentioned in your presentation and the 92.4% reported in your project document? Was 85% achieved on raw field images vs lab test data?",
        "status": "Requires Verification"
    })

    # Review notes for Project 1
    await db.reviews.insert_one({
        "_id": ObjectId(),
        "project_id": str(p1_id),
        "evaluator_id": str(evaluator_id),
        "status": "In Progress",
        "general_notes": "Student demonstrated good domain understanding. Prototype works on sample images.",
        "technical_observations": "Need clarification regarding dataset size and the discrepancy between 85% oral vs 92.4% written accuracy.",
        "questions_asked": ["How many total images were in your dataset?"],
        "follow_up": "Student to provide class distribution table and GitHub repository link.",
        "final_feedback": "Commendable effort. Strengthen statistical evaluation and document field validation metrics.",
        "overall_sentiment": "Promising",
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    })

    # 4. Additional Realistic Demo Projects (Projects 2, 3, 4, 5)
    demo_extras = [
        {
            "title": "Smart Hostel Energy Monitoring System",
            "domain": "IoT",
            "student_name": "S. Kaviya & M. Vignesh",
            "reg_no": "711221104045",
            "status": "Completed",
            "review_status": "Reviewed",
            "problem": "Unmonitored electricity consumption and peak energy wastage in educational hostel blocks.",
            "tech": ["Arduino", "ESP32", "MQTT", "Node.js", "MongoDB"],
            "algo": ["Threshold Anomaly Detection", "Kalman Filter"],
            "summary": "IoT sensor nodes deployed on hostel sub-meters measure voltage/current; data streams via MQTT to dashboard with automated cutoff alarms."
        },
        {
            "title": "Secure Online Examination Platform",
            "domain": "Cybersecurity / Web",
            "student_name": "R. Deepan",
            "reg_no": "711221104028",
            "status": "Completed",
            "review_status": "Not Reviewed",
            "problem": "Prevent unauthorized tab-switching, impersonation, and leaked question sets during remote assessments.",
            "tech": ["React", "FastAPI", "WebRTC", "OpenCV", "JWT", "PostgreSQL"],
            "algo": ["Head Pose Estimation", "Gaze Tracking", "SHA-256 Hashing"],
            "summary": "Proctored exam environment monitoring webcam gaze, browser tab focus, and encrypted assessment delivery."
        },
        {
            "title": "Hospital Queue Management System",
            "domain": "Web / AI",
            "student_name": "A. Sneha & G. Harish",
            "reg_no": "711221104088",
            "status": "Completed",
            "review_status": "In Progress",
            "problem": "Overcrowding in outpatient departments and unpredictable consultation wait times.",
            "tech": ["React", "Python", "FastAPI", "Scikit-Learn", "Redis"],
            "algo": ["Random Forest Regressor", "Dynamic Priority Queue"],
            "summary": "Digital token system with machine learning ETA prediction based on department historical throughput."
        },
        {
            "title": "Blockchain-Based Certificate Verification",
            "domain": "Blockchain",
            "student_name": "T. Naveen Kumar",
            "reg_no": "711221104062",
            "status": "Completed",
            "review_status": "Not Reviewed",
            "problem": "Proliferation of counterfeit educational degrees and cumbersome manual verification for employers.",
            "tech": ["Solidity", "Ethereum", "Web3.js", "IPFS", "React"],
            "algo": ["Keccak-256 Hashing", "Merkle Proofs"],
            "summary": "Tamper-proof credential issuance platform recording university certificate hashes on public blockchain with QR code verification."
        }
    ]

    for item in demo_extras:
        pid = ObjectId()
        proj = {
            "_id": pid,
            "title": item["title"],
            "domain": item["domain"],
            "project_type": "Team" if "&" in item["student_name"] else "Individual",
            "mentor_name": "Prof. R. Baskaran",
            "session_id": str(session_id),
            "status": "Completed",
            "review_status": item["review_status"],
            "evaluator_id": str(evaluator_id),
            "student": {
                "name": item["student_name"],
                "register_number": item["reg_no"],
                "department": "Computer Science & Engineering",
                "year": "IV",
                "section": "B",
                "email": f"{item['reg_no']}@student.edu"
            },
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }
        await db.projects.insert_one(proj)

        # Insert analysis
        await db.project_analysis.insert_one({
            "_id": ObjectId(),
            "project_id": str(pid),
            "project_title": item["title"],
            "domain": item["domain"],
            "problem_statement": item["problem"],
            "objective": f"Design and implement a scalable solution for {item['title']}.",
            "existing_system": "Manual processes with significant operational overhead.",
            "proposed_system": f"Automated digital architecture using {', '.join(item['tech'][:2])}.",
            "technologies": item["tech"],
            "programming_languages": ["Python", "JavaScript"] if "Python" in item["tech"] else ["JavaScript", "Solidity"],
            "frameworks": [t for t in item["tech"] if t in ["React", "FastAPI", "Node.js"]],
            "architecture": "Modular client-server / distributed architecture.",
            "modules": ["Data Collection", "Processing & Verification", "User UI"],
            "algorithms": item["algo"],
            "dataset": "Simulated and historical domain dataset",
            "dataset_size": "Not Mentioned",
            "methodology": "System engineering lifecycle with modular milestone validation.",
            "implementation": "Operational prototype deployed on test environment.",
            "results": "Tested under synthetic workload scenarios.",
            "evaluation_metrics": ["Latency", "Throughput", "Accuracy"],
            "limitations": ["Requires initial hardware configuration and reliable network connectivity."],
            "future_scope": ["Cloud enterprise clustering and automated telemetry."],
            "summary": f"**Title:** {item['title']}\n**Domain:** {item['domain']}\n**Problem:** {item['problem']}\n**Tech:** {', '.join(item['tech'])}\n**Summary:** {item['summary']}",
            "analysis_status": "Completed",
            "created_at": datetime.utcnow()
        })

        # Insert standard missing areas & questions
        await db.missing_areas.insert_one({
            "_id": ObjectId(),
            "project_id": str(pid),
            "category": "Methodology",
            "item": "Scalability Benchmarking Missing",
            "description": "System tested on low volume; performance under 1,000 concurrent requests is not evaluated.",
            "severity": "Medium",
            "source": "Project Report",
            "status": "Open"
        })

        await db.questions.insert_one({
            "_id": ObjectId(),
            "project_id": str(pid),
            "question": f"Why did you choose {item['algo'][0]} over other potential solutions?",
            "category": "Technical",
            "difficulty": "Intermediate",
            "priority": "High",
            "reason": f"Justify technical selection of {item['algo'][0]}.",
            "related_component": "Algorithms",
            "source": "Analysis Engine",
            "asked": False
        })
