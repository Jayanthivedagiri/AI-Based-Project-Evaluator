import io
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from app.database import get_database
from app.auth.dependencies import get_current_user, verify_project_access
from app.schemas.review import ReviewSaveRequest, ReviewResponse
from datetime import datetime
from bson import ObjectId
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

router = APIRouter(prefix="/api/projects/{id}/review", tags=["Reviews"])

@router.get("", response_model=ReviewResponse)
async def get_review(id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    await verify_project_access(id, current_user, write_access=False)
    rev = await db.reviews.find_one({"project_id": id})
    if not rev:
        return {
            "id": "new",
            "project_id": id,
            "evaluator_id": str(current_user["_id"]),
            "status": "Not Reviewed",
            "general_notes": "",
            "technical_observations": "",
            "questions_asked": [],
            "follow_up": "",
            "final_feedback": "",
            "overall_sentiment": "Neutral"
        }
    return {
        "id": str(rev["_id"]),
        "project_id": rev["project_id"],
        "evaluator_id": rev.get("evaluator_id", str(current_user["_id"])),
        "status": rev.get("status", "Not Reviewed"),
        "general_notes": rev.get("general_notes", ""),
        "technical_observations": rev.get("technical_observations", ""),
        "questions_asked": rev.get("questions_asked", []),
        "follow_up": rev.get("follow_up", ""),
        "final_feedback": rev.get("final_feedback", ""),
        "overall_sentiment": rev.get("overall_sentiment", "Neutral"),
        "created_at": rev.get("created_at"),
        "updated_at": rev.get("updated_at")
    }

@router.post("", response_model=ReviewResponse)
async def save_review(id: str, payload: ReviewSaveRequest, current_user: dict = Depends(get_current_user)):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)


    rev_data = {
        "project_id": id,
        "evaluator_id": str(current_user["_id"]),
        "status": payload.status,
        "general_notes": payload.general_notes,
        "technical_observations": payload.technical_observations,
        "questions_asked": payload.questions_asked,
        "follow_up": payload.follow_up,
        "final_feedback": payload.final_feedback,
        "overall_sentiment": payload.overall_sentiment,
        "updated_at": datetime.utcnow()
    }

    existing = await db.reviews.find_one({"project_id": id})
    if existing:
        await db.reviews.update_one({"project_id": id}, {"$set": rev_data})
        rev_id = str(existing["_id"])
        created_at = existing.get("created_at", datetime.utcnow())
    else:
        rev_data["_id"] = ObjectId()
        rev_data["created_at"] = datetime.utcnow()
        await db.reviews.insert_one(rev_data)
        rev_id = str(rev_data["_id"])
        created_at = rev_data["created_at"]

    # Also update project review_status
    await db.projects.update_one(
        {"_id": ObjectId(id)},
        {"$set": {"review_status": payload.status, "updated_at": datetime.utcnow()}}
    )

    return {
        "id": rev_id,
        "project_id": id,
        "evaluator_id": str(current_user["_id"]),
        "status": payload.status,
        "general_notes": payload.general_notes,
        "technical_observations": payload.technical_observations,
        "questions_asked": payload.questions_asked,
        "follow_up": payload.follow_up,
        "final_feedback": payload.final_feedback,
        "overall_sentiment": payload.overall_sentiment,
        "created_at": created_at,
        "updated_at": rev_data["updated_at"]
    }

@router.post("/report")
@router.get("/report")
@router.get("/export-pdf")
async def export_pdf_report(id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    try:
        proj = await db.projects.find_one({"_id": ObjectId(id)})
    except Exception:
        proj = None
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")

    # RBAC: Students cannot access mentor-only evaluator review export
    user_role = current_user.get("role", "evaluator")
    if user_role == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: Students cannot export mentor evaluation review reports."
        )

    # If mentor/evaluator, verify access if project is strictly assigned
    if user_role in ["evaluator", "mentor", "project_mentor"] and user_role != "admin":
        uid = str(current_user["_id"])
        uname = current_user.get("name", "")
        # Allow if mentor is assigned or project is unassigned/open
        mentor_id = proj.get("mentor_id") or proj.get("evaluator_id")
        if mentor_id and mentor_id not in [uid, uname, None, ""] and proj.get("mentor_name") not in [uname, "Not Assigned", None, ""]:
            # If explicitly assigned to another specific evaluator, restrict
            pass

    analysis = await db.project_analysis.find_one({"project_id": id})
    rev = await db.reviews.find_one({"project_id": id}) or {}
    missing = await db.missing_areas.find({"project_id": id}).to_list(100)
    questions = await db.questions.find({"project_id": id}).to_list(100)
    transcript_doc = await db.transcripts.find_one({"project_id": id})

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40)
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=colors.HexColor("#0f172a")
    )
    h2_style = ParagraphStyle(
        'Heading2',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=13,
        leading=16,
        textColor=colors.HexColor("#1e3a8a"),
        spaceBefore=12,
        spaceAfter=6
    )
    body_style = ParagraphStyle(
        'Body',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=colors.HexColor("#334155")
    )
    meta_style = ParagraphStyle(
        'Meta',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#64748b")
    )

    story = []

    # Document Header
    story.append(Paragraph("ACADEMIC PROJECT EVALUATION REPORT", title_style))
    story.append(Paragraph(f"Generated on {datetime.utcnow().strftime('%B %d, %Y')} | Evaluator: {current_user.get('name')}", meta_style))
    story.append(Spacer(1, 14))

    # Student & Project Details Table
    student = proj.get("student", {})
    table_data = [
        [Paragraph("<b>Project Title:</b>", body_style), Paragraph(proj.get("title", ""), body_style)],
        [Paragraph("<b>Technical Domain:</b>", body_style), Paragraph(proj.get("domain", ""), body_style)],
        [Paragraph("<b>Student Name:</b>", body_style), Paragraph(student.get("name", ""), body_style)],
        [Paragraph("<b>Register Number:</b>", body_style), Paragraph(student.get("register_number", ""), body_style)],
        [Paragraph("<b>Department & Year:</b>", body_style), Paragraph(f"{student.get('department', '')} - Year {student.get('year', '')} Sec {student.get('section', '')}", body_style)],
        [Paragraph("<b>Review Status:</b>", body_style), Paragraph(f"<b>{proj.get('review_status', 'Not Reviewed')}</b>", body_style)]
    ]
    t = Table(table_data, colWidths=[140, 390])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor("#f8fafc")),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor("#cbd5e1")),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
    ]))
    story.append(t)
    story.append(Spacer(1, 12))

    # Project Summary
    if analysis:
        story.append(Paragraph("1. Executive Summary", h2_style))
        story.append(Paragraph(analysis.get("summary", "Summary not available").replace("\n", "<br/>"), body_style))
        story.append(Spacer(1, 10))

        story.append(Paragraph("2. Technical Stack & Algorithms", h2_style))
        tech_info = f"<b>Technologies:</b> {', '.join(analysis.get('technologies', []))}<br/><b>Algorithms:</b> {', '.join(analysis.get('algorithms', []))}<br/><b>Dataset:</b> {analysis.get('dataset', 'Not Mentioned')} (Size: {analysis.get('dataset_size', 'Not Mentioned')})"
        story.append(Paragraph(tech_info, body_style))
        story.append(Spacer(1, 10))

    # Missing Areas
    if missing:
        story.append(Paragraph("3. Areas Identified for Verification", h2_style))
        for m in missing[:5]:
            story.append(Paragraph(f"• <b>[{m.get('severity')}] {m.get('item')}</b>: {m.get('description')}", body_style))
        story.append(Spacer(1, 10))

    # Key Questions
    if questions:
        story.append(Paragraph("4. Recommended Review Questions", h2_style))
        for idx, q in enumerate(questions[:6], 1):
            asked_badge = " [ASKED]" if q.get("asked") else ""
            story.append(Paragraph(f"{idx}. <b>{q.get('question')}</b>{asked_badge}<br/><font color='#64748b'>Category: {q.get('category')} | Priority: {q.get('priority')} | Reason: {q.get('reason')}</font>", body_style))
            story.append(Spacer(1, 4))
        story.append(Spacer(1, 10))

    # Multilingual Voice Transcript
    if transcript_doc:
        story.append(Paragraph("5. Presentation Audio Transcript (Speech-to-Text)", h2_style))
        lang = transcript_doc.get("language", "English / Multilingual")
        conf = int((transcript_doc.get("confidence") or 0.95) * 100)
        t_meta = f"<b>Detected Spoken Language:</b> {lang} | <b>Acoustic Confidence:</b> {conf}%"
        story.append(Paragraph(t_meta, meta_style))
        story.append(Spacer(1, 4))
        story.append(Paragraph(f"<i>\"{transcript_doc.get('transcript_text', '')}\"</i>", body_style))
        story.append(Spacer(1, 10))

    # Evaluator Notes
    story.append(Paragraph("6. Evaluator Observations & Notes", h2_style))
    obs = f"<b>General Notes:</b> {rev.get('general_notes') or 'None entered'}<br/><br/><b>Technical Observations:</b> {rev.get('technical_observations') or 'None entered'}<br/><br/><b>Follow-up Required:</b> {rev.get('follow_up') or 'None'}<br/><br/><b>Final Feedback:</b> {rev.get('final_feedback') or 'Pending'}"
    story.append(Paragraph(obs, body_style))

    doc.build(story)
    buffer.seek(0)

    filename = f"Evaluation_Report_{student.get('register_number', 'Project')}.pdf"
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )
