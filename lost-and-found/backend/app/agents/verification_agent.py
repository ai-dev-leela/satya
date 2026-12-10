import json
import re
from rapidfuzz import fuzz
from sqlalchemy.orm import Session
from ..models import AgentLog, Item, Match, VerificationQuestion


class VerificationAgent:
    @staticmethod
    def generate_questions(db: Session, match: Match, found_item: Item, lost_user_id: int) -> list[VerificationQuestion]:
        existing = db.query(VerificationQuestion).filter(VerificationQuestion.match_id == match.id).all()
        if existing:
            return existing
        words = [w for w in re.findall(r"[a-z0-9]+", f"{found_item.title} {found_item.description}".lower()) if len(w) >= 3]
        specs = [
            ("What primary color, sticker, or exterior mark appears on the item?", words[:5]),
            ("What is inside the front pocket, case, or main compartment?", words[2:8] or words[:5]),
            ("Which brand, printed text, or exact campus spot confirms ownership?", words[:6] + [found_item.location.lower()]),
        ]
        created = []
        for q_text, kws in specs:
            q = VerificationQuestion(match_id=match.id, question=q_text, expected_keywords_json=json.dumps(kws), asked_to_user_id=lost_user_id)
            db.add(q)
            created.append(q)
        db.commit()
        for q in created:
            db.refresh(q)
        db.add(AgentLog(match_id=match.id, agent_name="VerificationAgent", action="Challenge Generated", reasoning=f"Created 3 ownership verification prompts for Match #{match.id}."))
        db.commit()
        return created

    @staticmethod
    def evaluate_answers(db: Session, match_id: int, answers: list[dict]) -> tuple[int, list[VerificationQuestion]]:
        questions = db.query(VerificationQuestion).filter(VerificationQuestion.match_id == match_id).all()
        correct = 0
        for q in questions:
            ans_text = next((a["answer"] for a in answers if a["question_id"] == q.id), "").strip()
            expected = json.loads(q.expected_keywords_json)
            lower = ans_text.lower()
            is_ok = any(kw in lower for kw in expected) or fuzz.token_set_ratio(lower, " ".join(expected)) >= 45
            q.answer = ans_text
            q.is_correct = 1 if is_ok else 0
            if is_ok:
                correct += 1
        db.add(AgentLog(match_id=match_id, agent_name="VerificationAgent", action="Answers Scored", reasoning=f"Evaluated answers: {correct}/{len(questions)} correct."))
        db.commit()
        return correct, questions
