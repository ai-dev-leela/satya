import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..agents.matching_agent import MatchingAgent
from ..agents.notification_agent import NotificationAgent
from ..agents.verification_agent import VerificationAgent
from ..database import get_db
from ..models import AgentLog, Item, Match

router = APIRouter()


def serialize_match(db: Session, m: Match) -> dict:
    lost_item = db.query(Item).filter(Item.id == m.lost_item_id).first()
    found_item = db.query(Item).filter(Item.id == m.found_item_id).first()
    return {
        "id": m.id,
        "lost_item_id": m.lost_item_id,
        "found_item_id": m.found_item_id,
        "confidence": m.confidence,
        "score_breakdown": json.loads(m.score_breakdown_json),
        "status": m.status,
        "retry_count": m.retry_count,
        "created_at": m.created_at,
        "lost_item": lost_item,
        "found_item": found_item,
    }


@router.post("/matches/run/{item_id}")
def run_matching(item_id: int, db: Session = Depends(get_db)):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    created = MatchingAgent.run_for_item(db, item)
    for match, lost_item, found_item in created:
        if match.status == "verification":
            VerificationAgent.generate_questions(db, match, found_item, lost_item.user_id)
        NotificationAgent.notify_match_parties(db, match.id, lost_item, found_item, match.confidence, match.status)
    return {"new_matches_created": len(created), "matches": [serialize_match(db, m) for m, _, _ in created]}


@router.get("/matches")
def list_matches(status: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(Match)
    if status:
        query = query.filter(Match.status == status)
    return [serialize_match(db, m) for m in query.order_by(Match.confidence.desc()).all()]


@router.get("/matches/{match_id}")
def get_match(match_id: int, db: Session = Depends(get_db)):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    logs = db.query(AgentLog).filter(AgentLog.match_id == match_id).all()
    data = serialize_match(db, match)
    data["agent_logs"] = logs
    return data


@router.post("/matches/{match_id}/confirm")
def confirm_match(match_id: int, db: Session = Depends(get_db)):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    match.status = "verification"
    db.commit()
    lost_item = db.query(Item).filter(Item.id == match.lost_item_id).first()
    found_item = db.query(Item).filter(Item.id == match.found_item_id).first()
    if lost_item and found_item:
        VerificationAgent.generate_questions(db, match, found_item, lost_item.user_id)
        NotificationAgent.notify_match_parties(db, match.id, lost_item, found_item, match.confidence, "verification")
    return serialize_match(db, match)


@router.post("/matches/{match_id}/reject")
def reject_match(match_id: int, db: Session = Depends(get_db)):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    match.status = "rejected"
    db.commit()
    return serialize_match(db, match)
