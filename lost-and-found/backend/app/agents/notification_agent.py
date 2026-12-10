from sqlalchemy.orm import Session
from ..models import AgentLog, Notification


class NotificationAgent:
    @staticmethod
    def notify(db: Session, user_id: int, title: str, message: str, n_type: str = "info", item_id: int | None = None, match_id: int | None = None):
        notif = Notification(user_id=user_id, title=title, message=message, type=n_type, related_item_id=item_id, related_match_id=match_id)
        db.add(notif)
        db.commit()
        return notif

    @staticmethod
    def notify_match_parties(db: Session, match_id: int, lost_item, found_item, confidence: float, status: str):
        NotificationAgent.notify(db, lost_item.user_id, f"Match Found ({confidence}%)", f'Your lost "{lost_item.title}" matched found "{found_item.title}". Status: {status}.', status, lost_item.id, match_id)
        NotificationAgent.notify(db, found_item.user_id, f"Owner Match ({confidence}%)", f'Found "{found_item.title}" matched lost "{lost_item.title}".', status, found_item.id, match_id)
        db.add(AgentLog(match_id=match_id, agent_name="NotificationAgent", action="Parties Notified", reasoning=f"Sent in-app notifications to users #{lost_item.user_id} and #{found_item.user_id}."))
        db.commit()
