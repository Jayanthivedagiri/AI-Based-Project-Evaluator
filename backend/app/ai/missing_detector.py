import re
from typing import List, Dict, Any

def detect_missing_and_unclear_areas(
    project_id: str,
    extracted_fields: Dict[str, Any],
    combined_text: str
) -> List[Dict[str, Any]]:
    """
    Identifies missing and unclear technical information in student project submissions.
    Ensures grounded, non-hallucinatory evaluation assistance with polite academic phrasing.
    """
    areas = []
    text_lower = combined_text.lower()
    domain = (extracted_fields.get("domain") or "").lower()

    # 1. Dataset checks (especially for AI/ML/Data Science)
    if "ai" in domain or "machine learning" in domain or "vision" in domain or "data science" in domain:
        # Check Dataset Size
        size_val = str(extracted_fields.get("dataset_size", "")).lower()
        if not size_val or "not mentioned" in size_val or "not clearly" in size_val or not re.search(r'\d+', size_val):
            areas.append({
                "project_id": project_id,
                "category": "Dataset",
                "item": "Dataset Size Not Specified",
                "description": "The exact number of samples, images, or records used for training and validation is not clearly mentioned.",
                "severity": "High",
                "source": "Project Report / Document",
                "status": "Open"
            })

        # Check Train/Test Split
        has_split = bool(re.search(r'(\d+[:/]\d+|\d+%\s*[:/]?\s*\d+%|80[:/]20|70[:/]30|train.*test)', text_lower))
        if not has_split:
            areas.append({
                "project_id": project_id,
                "category": "Dataset",
                "item": "Train / Test Split Ratio Not Mentioned",
                "description": "The proportion of data partitioned for training, validation, and testing (e.g., 80:20 or 70:30) is not specified.",
                "severity": "High",
                "source": "Project Report",
                "status": "Open"
            })

        # Check Data Preprocessing
        has_preprocessing = any(w in text_lower for w in ["preprocess", "augmentation", "normalize", "scaling", "resiz", "clean"])
        if not has_preprocessing:
            areas.append({
                "project_id": project_id,
                "category": "Methodology",
                "item": "Data Preprocessing Steps Unclear",
                "description": "The text mentions dataset collection but does not adequately explain how data cleaning, normalization, or augmentation was performed.",
                "severity": "Medium",
                "source": "Presentation / Report",
                "status": "Open"
            })

        # Check Overfitting handling
        has_overfitting = any(w in text_lower for w in ["overfitting", "dropout", "regulariz", "early stopping", "cross validation", "k-fold"])
        if not has_overfitting:
            areas.append({
                "project_id": project_id,
                "category": "Algorithm",
                "item": "Overfitting Mitigation Not Explained",
                "description": "Techniques used to prevent the model from overfitting on training samples (such as Dropout or Regularization) are not mentioned.",
                "severity": "Medium",
                "source": "Project Report",
                "status": "Open"
            })

    # 2. IoT / Hardware checks
    elif "iot" in domain or "hardware" in domain:
        has_power = any(w in text_lower for w in ["power", "battery", "voltage", "consumption", "mah"])
        if not has_power:
            areas.append({
                "project_id": project_id,
                "category": "Architecture",
                "item": "Power Consumption & Battery Constraints Not Addressed",
                "description": "The IoT deployment architecture does not specify how battery life, voltage regulation, or sleep cycles are handled.",
                "severity": "Medium",
                "source": "Presentation",
                "status": "Open"
            })

    # 3. Web / Mobile / Cybersecurity checks
    elif "web" in domain or "cyber" in domain or "security" in domain:
        has_auth_sec = any(w in text_lower for w in ["auth", "jwt", "hash", "bcrypt", "oauth", "encrypt", "sanitiz", "csrf", "xss"])
        if not has_auth_sec:
            areas.append({
                "project_id": project_id,
                "category": "Implementation",
                "item": "Security & Authentication Architecture Unclear",
                "description": "The document describes application features but does not detail how user authentication, credential hashing, or session security are enforced.",
                "severity": "High",
                "source": "Project Report",
                "status": "Open"
            })

    # Database Selection Justification check
    db_used = str(extracted_fields.get("database_used") or "").lower()
    has_db_mention = any(d in text_lower for d in ["mongodb", "sql", "postgres", "mysql", "database", "nosql"]) or bool(db_used)
    has_db_justification = any(j in text_lower for j in ["why mongodb", "chosen because", "nosql over sql", "relational vs", "schema flexibility", "acid", "indexing strategy", "sharding", "document store"])
    if has_db_mention and not has_db_justification:
        areas.append({
            "project_id": project_id,
            "category": "Database",
            "item": "Database Selection and Justification Requires Clarification",
            "description": "A database is referenced in the project architecture, but the specific justification (e.g. Why MongoDB vs SQL, storage volume, and schema design) is not clearly explained.",
            "severity": "Medium",
            "source": "Project Architecture",
            "status": "Open"
        })

    # 4. General Evaluation Metrics & Baseline Comparison (All projects)
    metrics = extracted_fields.get("evaluation_metrics", [])
    if not metrics or len(metrics) == 0 or (len(metrics) == 1 and "not mentioned" in str(metrics[0]).lower()):
        areas.append({
            "project_id": project_id,
            "category": "Results",
            "item": "Formal Evaluation Metrics Not Defined",
            "description": "Performance measurement criteria (e.g., Accuracy, Latency, Precision, Recall, or Throughput) are not formally detailed.",
            "severity": "High",
            "source": "Project Document",
            "status": "Open"
        })

    # 5. Baseline / Existing System Comparison
    has_comparison = any(w in text_lower for w in ["comparison", "benchmark", "baseline", "compared to", "existing system achieve", "improvement over"])
    if not has_comparison:
        areas.append({
            "project_id": project_id,
            "category": "Results",
            "item": "Comparative Analysis Against Existing Systems Missing",
            "description": "The proposed system claims improvements, but quantitative benchmarking against existing techniques is not provided.",
            "severity": "Medium",
            "source": "Project Report / PPT",
            "status": "Open"
        })

    # 6. Limitations check
    limits = extracted_fields.get("limitations", [])
    if not limits or len(limits) == 0 or (len(limits) == 1 and "not clearly" in str(limits[0]).lower()):
        areas.append({
            "project_id": project_id,
            "category": "Limitations",
            "item": "System Limitations Not Clearly Stated",
            "description": "Boundary conditions, failure modes, or hardware/network constraints under which the project fails are not explicitly discussed.",
            "severity": "Low",
            "source": "Project Documentation",
            "status": "Open"
        })

    return areas
