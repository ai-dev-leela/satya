import json
from sqlalchemy.orm import Session
from ..models import AgentLog, Item, Match
from ..services.matching_service import compute_match_confidence


class MatchingAgent:
    @staticmethod
    def run_for_item(db: Session, source_item: Item) -> list[tuple[Match, Item, Item]]:
        opposite = "found" if source_item.report_type == "lost" else "lost"
        candidates = db.query(Item).filter(Item.report_type == opposite, Item.status.in_(["open", "matched", "verification"])).all()
        created = []
        for cand in candidates:
            lost_item = source_item if source_item.report_type == "lost" else cand
            found_item = source_item if source_item.report_type == "found" else cand
            exists = db.query(Match).filter(Match.lost_item_id == lost_item.id, Match.found_item_id == found_item.id).first()
            if exists:
                continue
            confidence, breakdown = compute_match_confidence(lost_item, found_item)
            if confidence < 55.0:
                continue
            status = "verification" if confidence >= 75.0 else "suggested"
            match = Match(lost_item_id=lost_item.id, found_item_id=found_item.id, confidence=confidence, score_breakdown_json=json.dumps(breakdown), status=status)
            db.add(match)
            db.commit()
            db.refresh(match)
            next_item_status = "verification" if status == "verification" else "matched"
            for item in (lost_item, found_item):
                if item.status == "open":
                    item.status = next_item_status
            db.add(AgentLog(match_id=match.id, agent_name="MatchingAgent", action="Match Found", reasoning=f"Scored Lost #{lost_item.id} vs Found #{found_item.id} at {confidence}% ({status})."))
            db.commit()
            created.append((match, lost_item, found_item))
        return created
