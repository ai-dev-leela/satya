from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(200), unique=True, index=True, nullable=False)
    phone = Column(String(40), default="", nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    items = relationship("Item", back_populates="user")


class Item(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    report_type = Column(String(10), nullable=False)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(String(60), nullable=False)
    location = Column(String(140), nullable=False)
    occurred_at = Column(String(60), nullable=False)
    image_path = Column(String(300), nullable=True)
    image_hash = Column(String(64), nullable=True)
    status = Column(String(20), default="open", nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)

    user = relationship("User", back_populates="items")


class Match(Base):
    __tablename__ = "matches"
    __table_args__ = (UniqueConstraint("lost_item_id", "found_item_id", name="uq_lost_found_pair"),)

    id = Column(Integer, primary_key=True, index=True)
    lost_item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    found_item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False)
    confidence = Column(Float, nullable=False)
    score_breakdown_json = Column(Text, nullable=False)
    status = Column(String(20), default="suggested", nullable=False)
    retry_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class VerificationQuestion(Base):
    __tablename__ = "verification_questions"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id", ondelete="CASCADE"), nullable=False)
    question = Column(Text, nullable=False)
    expected_keywords_json = Column(Text, nullable=False)
    asked_to_user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    answer = Column(Text, nullable=True)
    is_correct = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(50), default="info", nullable=False)
    is_read = Column(Integer, default=0, nullable=False)
    related_item_id = Column(Integer, nullable=True)
    related_match_id = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=utcnow, nullable=False)


class AgentLog(Base):
    __tablename__ = "agent_logs"

    id = Column(Integer, primary_key=True, index=True)
    match_id = Column(Integer, ForeignKey("matches.id", ondelete="CASCADE"), nullable=True)
    agent_name = Column(String(60), nullable=False)
    action = Column(String(120), nullable=False)
    reasoning = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utcnow, nullable=False)
