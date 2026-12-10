from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from ..agents.orchestrator import DetectiveOrchestrator
from ..models import AgentLog, Item, Match, Notification, User, VerificationQuestion


def seed_demo_data(db: Session):
    db.query(AgentLog).delete()
    db.query(Notification).delete()
    db.query(VerificationQuestion).delete()
    db.query(Match).delete()
    db.query(Item).delete()
    db.query(User).delete()
    db.commit()

    users = [
        User(name="Maya Lin", email="maya.lin@campus.edu", phone="+1 (555) 234-8910"),
        User(name="Rohan Kapoor", email="rohan.kapoor@campus.edu", phone="+1 (555) 391-4421"),
        User(name="Elena Vance", email="elena.vance@campus.edu", phone="+1 (555) 418-7732"),
        User(name="Marcus Sterling", email="marcus.sterling@campus.edu", phone="+1 (555) 602-1194"),
    ]
    db.add_all(users)
    db.commit()
    for u in users:
        db.refresh(u)

    now = datetime.now(timezone.utc)
    samples = [
        (users[0].id, "lost", "Midnight Blue Smartphone with Clear Case", "Pixel smartphone in clear case with amber star sticker on the back.", "Phone", "CSE Block", (now - timedelta(hours=5)).isoformat()),
        (users[1].id, "found", "Blue Pixel Smartphone & Amber Star Sticker", "Found midnight blue smartphone in transparent case with amber star sticker.", "Phone", "CSE Block", (now - timedelta(hours=4)).isoformat()),
        (users[2].id, "lost", "Matte Charcoal Wireless Headphones", "Matte black over-ear wireless headphones with silver hinges and USB-C port.", "Electronics", "Library", (now - timedelta(hours=26)).isoformat()),
        (users[3].id, "found", "Black Over-Ear Wireless Headphones", "Found matte black wireless over-ear headphones with silver hinge brackets at Library.", "Electronics", "Library", (now - timedelta(hours=25)).isoformat()),
        (users[3].id, "lost", "Brown Leather Bifold Wallet", "Brown leather wallet with library card near Cafeteria.", "Wallet", "Cafeteria", (now - timedelta(hours=60)).isoformat()),
        (users[0].id, "found", "Cognac Handcrafted Leather Wallet", "Found cognac leather wallet stamped EST. 1978 at Hostel Block A.", "Wallet", "Hostel Block A", (now - timedelta(hours=10)).isoformat()),
        (users[1].id, "lost", "Indigo & Amber Campus ID Lanyard", "Student ID card on woven indigo and amber lanyard at Sports Ground.", "ID Card", "Sports Ground", (now - timedelta(hours=12)).isoformat()),
        (users[2].id, "found", "Woven Indigo & Amber Student ID Card", "Found student ID card in clear holder on indigo amber lanyard at Sports Ground.", "ID Card", "Sports Ground", (now - timedelta(hours=11)).isoformat()),
        (users[0].id, "lost", "Introduction to Algorithms Textbook", "Blue hardcover Cormen textbook with sticky tabs at Library.", "Books", "Library", (now - timedelta(hours=18)).isoformat()),
        (users[3].id, "found", "Cormen Algorithms Hardcover with Tabs", "Found Algorithms 3rd edition hardcover with yellow and pink sticky tabs at Library.", "Books", "Library", (now - timedelta(hours=17)).isoformat()),
        (users[2].id, "lost", "Tortoiseshell Reading Glasses", "Round tortoiseshell glasses in gray felt sleeve at Cafeteria.", "Accessories", "Cafeteria", (now - timedelta(hours=22)).isoformat()),
        (users[1].id, "found", "Silver Campus Keychain & Brass Tag", "Found silver keyring with brass apartment tag at Hostel Block A.", "Accessories", "Hostel Block A", (now - timedelta(hours=15)).isoformat()),
    ]

    for uid, rtype, title, desc, cat, loc, occ in samples:
        DetectiveOrchestrator.handle_new_item(
            db, user_id=uid, report_type=rtype, title=title, description=desc,
            category=cat, location=loc, occurred_at=occ, image_path=None, image_hash=None
        )
    return {"message": "Demo data seeded", "users": len(users), "items": len(samples)}
