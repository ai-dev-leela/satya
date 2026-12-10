from sqlalchemy.orm import Session
from ..models import AgentLog, Item, Match
from .notification_agent import NotificationAgent


class ResolutionAgent:
    @staticmethod
    def resolve(db: Session, match: Match):
        match.status = "confirmed"
        lost_item = db.query(Item).filter(Item.id == match.lost_item_id).first()
        found_item = db.query(Item).filter(Item.id == match.found_item_id).first()
        if lost_item:
            lost_item.status = "resolved"
        if found_item:
            found_item.status = "resolved"
        db.commit()
        if lost_item and found_item:
            NotificationAgent.notify(db, lost_item.user_id, "Ownership Confirmed", f'Ownership verified for "{lost_item.title}".', "resolved", lost_item.id, match.id)
            NotificationAgent.notify(db, found_item.user_id, "Handoff Authorized", f'Owner verified for "{found_item.title}".', "resolved", found_item.id, match.id)
        db.add(AgentLog(match_id=match.id, agent_name="ResolutionAgent", action="Case Resolved", reasoning=f"Marked Match #{match.id} confirmed and both items resolved."))
        db.commit()

    @staticmethod
    def reject(db: Session, match: Match):
        match.status = "rejected"
        db.add(AgentLog(match_id=match.id, agent_name="ResolutionAgent", action="Match Rejected", reasoning=f"Verification below threshold for Match #{match.id}."))
        db.commit()
