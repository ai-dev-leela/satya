from sqlalchemy.orm import Session
from .intake_agent import IntakeAgent
from .matching_agent import MatchingAgent
from .notification_agent import NotificationAgent
from .resolution_agent import ResolutionAgent
from .verification_agent import VerificationAgent


class DetectiveOrchestrator:
    @staticmethod
    def handle_new_item(db: Session, **kwargs):
        item = IntakeAgent.run(db, **kwargs)
        created = MatchingAgent.run_for_item(db, item)
        for match, lost_item, found_item in created:
            if match.status == "verification":
                VerificationAgent.generate_questions(db, match, found_item, lost_item.user_id)
            NotificationAgent.notify_match_parties(db, match.id, lost_item, found_item, match.confidence, match.status)
        return item, [m for m, _, _ in created]

    @staticmethod
    def submit_verification(db: Session, match, answers: list[dict]):
        correct, questions = VerificationAgent.evaluate_answers(db, match.id, answers)
        if correct >= 2:
            ResolutionAgent.resolve(db, match)
            return True, correct, questions
        ResolutionAgent.reject(db, match)
        return False, correct, questions
