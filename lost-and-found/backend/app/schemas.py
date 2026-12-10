from datetime import datetime
from typing import Any, List, Optional
from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    phone: str = ""


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    phone: str
    created_at: datetime

    class Config:
        from_attributes = True


class ItemOut(BaseModel):
    id: int
    user_id: int
    report_type: str
    title: str
    description: str
    category: str
    location: str
    occurred_at: str
    image_path: Optional[str] = None
    image_hash: Optional[str] = None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class AnswerItem(BaseModel):
    question_id: int
    answer: str


class VerificationAnswerSubmit(BaseModel):
    answers: List[AnswerItem]


class NotificationOut(BaseModel):
    id: int
    user_id: int
    title: str
    message: str
    type: str
    is_read: int
    related_item_id: Optional[int] = None
    related_match_id: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True


class AgentLogOut(BaseModel):
    id: int
    match_id: Optional[int] = None
    agent_name: str
    action: str
    reasoning: str
    created_at: datetime

    class Config:
        from_attributes = True


class MatchOut(BaseModel):
    id: int
    lost_item_id: int
    found_item_id: int
    confidence: float
    score_breakdown: Any
    status: str
    created_at: datetime
