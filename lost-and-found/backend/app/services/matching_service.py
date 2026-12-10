from datetime import datetime
from rapidfuzz import fuzz
from .image_service import compute_image_similarity


def compute_time_proximity(time_a: str, time_b: str) -> float:
    try:
        dt_a = datetime.fromisoformat(time_a.replace("Z", "+00:00"))
        dt_b = datetime.fromisoformat(time_b.replace("Z", "+00:00"))
    except ValueError:
        return 50.0
    diff_hours = abs((dt_a - dt_b).total_seconds()) / 3600.0
    if diff_hours <= 2:
        return 100.0
    if diff_hours <= 6:
        return 95.0
    if diff_hours <= 24:
        return 88.0
    if diff_hours <= 48:
        return 72.0
    if diff_hours <= 72:
        return 55.0
    if diff_hours <= 168:
        return 35.0
    return 15.0


def compute_match_confidence(lost_item, found_item) -> tuple[float, dict]:
    img_score = compute_image_similarity(lost_item.image_hash, found_item.image_hash)
    text_score = round(
        fuzz.token_set_ratio(
            f"{lost_item.title} {lost_item.description}",
            f"{found_item.title} {found_item.description}",
        ),
        1,
    )
    cat_score = 100.0 if lost_item.category.strip().lower() == found_item.category.strip().lower() else 0.0
    loc_score = round(fuzz.token_set_ratio(lost_item.location, found_item.location), 1)
    time_score = compute_time_proximity(lost_item.occurred_at, found_item.occurred_at)

    if img_score is not None:
        weights = {"image": 0.35, "text": 0.30, "category": 0.15, "location": 0.10, "time": 0.10}
        score = (
            img_score * 0.35
            + text_score * 0.30
            + cat_score * 0.15
            + loc_score * 0.10
            + time_score * 0.10
        )
    else:
        base = 0.65
        weights = {
            "image": 0.0,
            "text": round(0.30 / base, 3),
            "category": round(0.15 / base, 3),
            "location": round(0.10 / base, 3),
            "time": round(0.10 / base, 3),
        }
        score = (
            text_score * (0.30 / base)
            + cat_score * (0.15 / base)
            + loc_score * (0.10 / base)
            + time_score * (0.10 / base)
        )

    confidence = round(min(100.0, max(0.0, score)), 1)
    breakdown = {
        "image_score": img_score,
        "text_score": text_score,
        "category_score": cat_score,
        "location_score": loc_score,
        "time_score": time_score,
        "weights": weights,
        "image_available": img_score is not None,
    }
    return confidence, breakdown
