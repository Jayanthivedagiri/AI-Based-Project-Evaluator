import re
from typing import List, Dict, Any

def check_consistency(
    project_id: str,
    doc_text: str,
    audio_transcript: str,
    extracted_fields: Dict[str, Any]
) -> List[Dict[str, Any]]:
    """
    Compares the student's spoken audio presentation transcript against written PDF/PPT documents.
    Detects numerical discrepancies, divergent algorithm/technology claims, or missing spoken components.
    Uses polite, non-accusatory academic language: 'Potential inconsistency — requires evaluator verification'.
    """
    inconsistencies: List[Dict[str, Any]] = []

    if not audio_transcript or not doc_text:
        return inconsistencies

    doc_lower = doc_text.lower()
    audio_lower = audio_transcript.lower()

    # 1. Check for Accuracy / Numerical Metric Discrepancies
    # Search for percentages in doc vs audio
    doc_percentages = re.findall(r'(\d+(?:\.\d+)?)\s*%', doc_text)
    audio_percentages = re.findall(r'(\d+(?:\.\d+)?)\s*%', audio_transcript)

    if doc_percentages and audio_percentages:
        # Check if prominent percentages differ
        top_doc_pct = doc_percentages[0]
        top_audio_pct = audio_percentages[0]
        if top_doc_pct != top_audio_pct and abs(float(top_doc_pct) - float(top_audio_pct)) > 1.0:
            inconsistencies.append({
                "project_id": project_id,
                "source_a": f"Project Document (Report/PPT): mentions {top_doc_pct}%",
                "source_b": f"Presentation Audio Transcript: states {top_audio_pct}%",
                "issue_type": "Quantitative Metric Discrepancy",
                "description": f"The reported accuracy or performance value differs between the spoken presentation ({top_audio_pct}%) and the project document ({top_doc_pct}%).",
                "evidence": f"Document: '...{top_doc_pct}%...' vs. Spoken Audio: '...{top_audio_pct}%...'",
                "severity": "High",
                "verification_question": f"Can you clarify the difference between the {top_audio_pct}% performance mentioned during your oral presentation and the {top_doc_pct}% recorded in your project document?",
                "status": "Requires Verification"
            })

    # 2. Check for Algorithm Divergence
    # Check if a model is prominently mentioned in doc but different in audio
    doc_has_cnn = "cnn" in doc_lower or "convolutional" in doc_lower
    audio_has_svm = "svm" in audio_lower or "support vector" in audio_lower
    audio_has_random_forest = "random forest" in audio_lower

    if doc_has_cnn and (audio_has_svm or audio_has_random_forest):
        other_algo = "SVM" if audio_has_svm else "Random Forest"
        inconsistencies.append({
            "project_id": project_id,
            "source_a": "Project Document: Convolutional Neural Network (CNN)",
            "source_b": f"Presentation Audio Transcript: Mentions {other_algo}",
            "issue_type": "Model Architecture Divergence",
            "description": f"The document emphasizes deep learning CNN architecture, whereas the oral presentation referenced {other_algo}.",
            "evidence": f"Document emphasizes CNN; presentation audio refers to {other_algo}.",
            "severity": "Medium",
            "verification_question": f"Your project report highlights CNN, but during the presentation {other_algo} was mentioned. Was {other_algo} used as an initial baseline or in final deployment?",
            "status": "Requires Verification"
        })

    # 3. Check for Dataset Source Discrepancy
    doc_has_kaggle = "kaggle" in doc_lower
    audio_has_custom = "custom collected" in audio_lower or "we collected manually" in audio_lower or "our own images" in audio_lower
    if doc_has_kaggle and audio_has_custom:
        inconsistencies.append({
            "project_id": project_id,
            "source_a": "Project Document: Kaggle Benchmark Dataset",
            "source_b": "Presentation Audio: Manually Collected Real-World Data",
            "issue_type": "Dataset Origin Disparity",
            "description": "The written report cites an open-access Kaggle dataset, but the oral explanation states that data was collected directly by the students.",
            "evidence": "Report cites open Kaggle repository; audio presentation claims primary self-collected data.",
            "severity": "Medium",
            "verification_question": "Did your experimental evaluation rely solely on the Kaggle dataset, or did you augment it with primary field data as described in your presentation?",
            "status": "Requires Verification"
        })

    # 4. Fallback check: If no specific discrepancy was triggered, provide a verified matching notice or baseline check
    if not inconsistencies:
        # Check if audio is very brief compared to comprehensive document
        if len(audio_transcript.split()) < 40 and len(doc_text.split()) > 200:
            inconsistencies.append({
                "project_id": project_id,
                "source_a": "Project Document (Comprehensive)",
                "source_b": "Audio Presentation (Brief Summary)",
                "issue_type": "Presentation Depth Variance",
                "description": "The oral presentation was condensed and omitted specific implementation workflows detailed in the written report.",
                "evidence": "Audio transcript length is under 50 words compared to detailed documentation.",
                "severity": "Low",
                "verification_question": "Could you walk us through the implementation details described in Section 4 of your report which were summarized during the audio presentation?",
                "status": "Requires Verification"
            })

    return inconsistencies
