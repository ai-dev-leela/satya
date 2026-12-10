from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..agents.orchestrator import DetectiveOrchestrator
from ..agents.verification_agent import VerificationAgent
from ..database import get_db
from ..models import Item, Match, VerificationQuestion
from ..schemas import VerificationAnswerSubmit

router = APIRouter()


@router.get("/verification/{match_id}/questions")
def get_questions(match_id: int, db: Session = Depends(get_db)):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    questions = db.query(VerificationQuestion).filter(VerificationQuestion.match_id == match_id).all()
    if not questions:
        lost_item = db.query(Item).filter(Item.id == match.lost_item_id).first()
        found_item = db.query(Item).filter(Item.id == match.found_item_id).first()
        if lost_item and found_item:
            questions = VerificationAgent.generate_questions(db, match, found_item, lost_item.user_id)
    return {"match_id": match_id, "questions": questions}


@router.post("/verification/{match_id}/answer")
def answer_verification(match_id: int, payload: VerificationAnswerSubmit, db: Session = Depends(get_db)):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    passed, correct, questions = DetectiveOrchestrator.submit_verification(
        db, match, [a.model_dump() for a in payload.answers]
    )
    return {"passed": passed, "correct_count": correct, "questions": questions, "match_status": match.status}


@router.get("/verification/{match_id}/result")
def verification_result(match_id: int, db: Session = Depends(get_db)):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    questions = db.query(VerificationQuestion).filter(VerificationQuestion.match_id == match_id).all()
    correct = sum(1 for q in questions if q.is_correct == 1)
    return {"match_id": match_id, "status": match.status, "correct_count": correct, "total_count": len(questions)}
