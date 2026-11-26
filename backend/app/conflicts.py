from datetime import datetime, timedelta

from sqlalchemy import literal_column, or_, select
from sqlalchemy.orm import Session

from app.models import ClassSession, SessionInstructor, User
from app.timeutil import local_label


def find_conflicts(
    db: Session,
    starts_at: datetime,
    duration_min: int,
    room_id: int,
    instructor_ids: list[int],
    exclude_id: int | None = None,
) -> list[str]:
    """Overlap rule: start < other_end AND end > other_start."""
    end = starts_at + timedelta(minutes=duration_min)
    other_end = ClassSession.starts_at + ClassSession.duration_min * literal_column("interval '1 minute'")
    as_co = select(SessionInstructor.session_id).where(
        SessionInstructor.instructor_id.in_(instructor_ids)
    )
    q = select(ClassSession).where(
        ClassSession.starts_at < end,
        other_end > starts_at,
        or_(
            ClassSession.room_id == room_id,
            ClassSession.primary_instructor_id.in_(instructor_ids),
            ClassSession.id.in_(as_co),
        ),
    )
    if exclude_id is not None:
        q = q.where(ClassSession.id != exclude_id)

    messages = []
    for s in db.scalars(q):
        when = f"'{s.studio_class.title}' at {local_label(s.starts_at)}"
        if s.room_id == room_id:
            messages.append(f"Room {s.room.name} is already booked for {when}")
        busy = ({s.primary_instructor_id} | {u.id for u in s.co_instructors}) & set(instructor_ids)
        for uid in busy:
            messages.append(f"{db.get(User, uid).name} is already teaching {when}")
    return messages
