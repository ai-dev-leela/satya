from sqlalchemy.orm import Session
from ..models import AgentLog, Item

CANONICAL_CATEGORIES = {"id card": "ID Card", "phone": "Phone", "wallet": "Wallet", "books": "Books", "accessories": "Accessories", "electronics": "Electronics"}


class IntakeAgent:
    @staticmethod
    def run(db: Session, user_id: int, report_type: str, title: str, description: str, category: str, location: str, occurred_at: str, image_path: str | None, image_hash: str | None) -> Item:
        norm_cat = CANONICAL_CATEGORIES.get(category.strip().lower(), category.strip().title() or "Accessories")
        norm_loc = " ".join(location.strip().split())
        item = Item(
            user_id=user_id,
            report_type=report_type.lower(),
            title=title.strip(),
            description=description.strip(),
            category=norm_cat,
            location=norm_loc,
            occurred_at=occurred_at,
            image_path=image_path,
            image_hash=image_hash,
            status="open",
        )
        db.add(item)
        db.commit()
        db.refresh(item)
        hash_note = f"extracted pHash {image_hash[:8]}..." if image_hash else "no image uploaded"
        db.add(AgentLog(agent_name="IntakeAgent", action="Item Registered", reasoning=f'Validated {report_type} report "{item.title}", normalized "{norm_cat}" at "{norm_loc}", {hash_note}.'))
        db.commit()
        return item
