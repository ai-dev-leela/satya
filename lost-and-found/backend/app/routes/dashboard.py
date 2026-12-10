from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import AgentLog, Item, Match
from ..services.seed import seed_demo_data

router = APIRouter()


@router.get("/dashboard/stats")
def dashboard_stats(db: Session = Depends(get_db)):
    return {
        "total_lost": db.query(Item).filter(Item.report_type == "lost").count(),
        "total_found": db.query(Item).filter(Item.report_type == "found").count(),
        "matches_found": db.query(Match).filter(Match.status != "rejected").count(),
        "items_returned": db.query(Match).filter(Match.status == "confirmed").count(),
        "agent_timeline": db.query(AgentLog).order_by(AgentLog.id.desc()).limit(25).all(),
    }


@router.post("/seed")
def trigger_seed(db: Session = Depends(get_db)):
    return seed_demo_data(db)
