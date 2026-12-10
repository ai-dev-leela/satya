from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import or_
from sqlalchemy.orm import Session
from ..agents.orchestrator import DetectiveOrchestrator
from ..database import get_db
from ..models import Item, Match, User
from ..schemas import UserCreate
from ..services.image_service import save_and_hash_image

router = APIRouter()


@router.post("/users")
def create_or_get_user(payload: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        return existing
    user = User(name=payload.name.strip(), email=payload.email.lower(), phone=payload.phone.strip())
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.get("/users/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.post("/items")
async def create_item(
    report_type: str = Form(...),
    title: str = Form(...),
    description: str = Form(...),
    category: str = Form(...),
    location: str = Form(...),
    occurred_at: str = Form(...),
    email: str = Form(...),
    name: str = Form("Campus Member"),
    phone: str = Form(""),
    image: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.email == email.strip().lower()).first()
    if not user:
        user = User(name=name.strip(), email=email.strip().lower(), phone=phone.strip())
        db.add(user)
        db.commit()
        db.refresh(user)

    img_path, img_hash = (None, None)
    if image and image.filename:
        try:
            img_path, img_hash = await save_and_hash_image(image)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))

    item, matches = DetectiveOrchestrator.handle_new_item(
        db,
        user_id=user.id,
        report_type=report_type,
        title=title,
        description=description,
        category=category,
        location=location,
        occurred_at=occurred_at,
        image_path=img_path,
        image_hash=img_hash,
    )
    return {"item": item, "matches": matches}


@router.get("/items")
def list_items(
    type: Optional[str] = None,
    status: Optional[str] = None,
    category: Optional[str] = None,
    q: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Item)
    if type in ("lost", "found"):
        query = query.filter(Item.report_type == type)
    if status:
        query = query.filter(Item.status == status)
    if category:
        query = query.filter(Item.category == category)
    if q:
        pattern = f"%{q.strip()}%"
        query = query.filter(or_(Item.title.ilike(pattern), Item.description.ilike(pattern), Item.location.ilike(pattern)))
    return query.order_by(Item.id.desc()).all()


@router.get("/items/{item_id}")
def get_item(item_id: int, db: Session = Depends(get_db)):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    matches = db.query(Match).filter(or_(Match.lost_item_id == item_id, Match.found_item_id == item_id)).all()
    return {"item": item, "matches": matches}


@router.delete("/items/{item_id}")
def delete_item(item_id: int, db: Session = Depends(get_db)):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    db.delete(item)
    db.commit()
    return {"deleted": True, "id": item_id}
