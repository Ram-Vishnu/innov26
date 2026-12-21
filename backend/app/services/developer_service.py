from typing import Optional
from sqlalchemy.orm import Session

from app.core.database import Developer


def list_developers_context(db: Session) -> list[dict]:
    developers = db.query(Developer).all()
    return [
        {
            "id": dev.id,
            "name": dev.name,
            "email": dev.email,
            "skills": dev.skills or [],
            "active_workload": dev.active_workload,
            "is_available": dev.is_available,
        }
        for dev in developers
    ]


def assign_developer(
    db: Session,
    explicit_assignee: Optional[str],
    task_text: str,
) -> Optional[Developer]:
    """Match developer by explicit name/email first, then fall back to skills & workload."""
    developers = db.query(Developer).filter(Developer.is_available.is_(True)).all()
    if not developers:
        return None

    if explicit_assignee:
        target = explicit_assignee.strip().lower()
        for dev in developers:
            if dev.name.strip().lower() == target or dev.email.strip().lower() == target:
                return dev

    # Fallback: score by skill match and lowest active workload
    text_lower = task_text.lower()
    best_dev: Optional[Developer] = None
    best_score = 0.0

    for dev in developers:
        skill_hits = sum(1 for skill in (dev.skills or []) if skill.lower() in text_lower)
        if skill_hits > 0:
            score = skill_hits - (dev.active_workload * 0.1)
            if best_dev is None or score > best_score:
                best_score = score
                best_dev = dev

    return best_dev
