from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.conflicts import find_conflicts
from app.db import get_db
from app.deps import require_any, require_staff
from app.models import (Booking, BookingStatus, ClassSession, Role, Room,
                        SessionInstructor, StudioClass, User)
from app.timeutil import to_utc

router = APIRouter(prefix="/sessions", tags=["sessions"])


class SessionIn(BaseModel):
    class_id: int
    starts_at: datetime
    room_id: int
    primary_instructor_id: int
    duration_min: int | None = Field(default=None, gt=0, le=600)
    capacity: int | None = Field(default=None, gt=0, le=500)


def serialize(s: ClassSession) -> dict:
    return {
        "id": s.id,
        "class_id": s.class_id,
        "class_title": s.studio_class.title,
        "starts_at": s.starts_at,
        "duration_min": s.duration_min,
        "capacity": s.capacity,
        "room_id": s.room_id,
        "room_name": s.room.name,
        "primary_instructor_id": s.primary_instructor_id,
        "primary_instructor_name": s.primary_instructor.name,
        "co_instructors": [{"id": u.id, "name": u.name} for u in s.co_instructors],
    }


def _resolve(db: Session, body: SessionIn):
    cls = db.get(StudioClass, body.class_id)
    if not cls:
        raise HTTPException(404, "Class not found")
    if not db.get(Room, body.room_id):
        raise HTTPException(404, "Room not found")
    inst = db.get(User, body.primary_instructor_id)
    if not inst or inst.role != Role.instructor:
        raise HTTPException(422, "Primary instructor must be a user with the instructor role")
    return cls, to_utc(body.starts_at)


def _can_see(user: User, s: ClassSession) -> bool:
    if user.role == Role.staff:
        return True
    return user.id == s.primary_instructor_id or user.id in {u.id for u in s.co_instructors}


@router.get("")
def list_sessions(class_id: int | None = None, db: Session = Depends(get_db),
                  user: User = Depends(require_any)):
    q = select(ClassSession).order_by(ClassSession.starts_at)
    if class_id:
        q = q.where(ClassSession.class_id == class_id)
    if user.role == Role.instructor:
        mine = select(SessionInstructor.session_id).where(SessionInstructor.instructor_id == user.id)
        q = q.where(or_(ClassSession.primary_instructor_id == user.id, ClassSession.id.in_(mine)))
    return [serialize(s) for s in db.scalars(q)]


@router.get("/{session_id}")
def get_session(session_id: int, db: Session = Depends(get_db), user: User = Depends(require_any)):
    s = db.get(ClassSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")
    if not _can_see(user, s):
        raise HTTPException(403, "This is not one of your sessions")
    return serialize(s)


@router.post("", status_code=201)
def create_session(body: SessionIn, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    cls, starts = _resolve(db, body)
    if cls.archived_at is not None:
        raise HTTPException(409, "Class is archived; restore it before scheduling sessions")
    duration = body.duration_min or cls.default_duration_min
    capacity = body.capacity or cls.default_capacity
    clashes = find_conflicts(db, starts, duration, body.room_id, [body.primary_instructor_id])
    if clashes:
        raise HTTPException(409, "; ".join(clashes))
    s = ClassSession(class_id=cls.id, starts_at=starts, duration_min=duration, capacity=capacity,
                     room_id=body.room_id, primary_instructor_id=body.primary_instructor_id)
    db.add(s)
    db.commit()
    return serialize(s)


@router.put("/{session_id}")
def update_session(session_id: int, body: SessionIn, db: Session = Depends(get_db),
                   _: User = Depends(require_staff)):
    s = db.get(ClassSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")
    cls, starts = _resolve(db, body)
    duration = body.duration_min or cls.default_duration_min
    capacity = body.capacity or cls.default_capacity
    booked = db.scalar(select(func.count()).select_from(Booking).where(
        Booking.session_id == s.id, Booking.status == BookingStatus.booked)) or 0
    if capacity < booked:
        raise HTTPException(409, f"Capacity {capacity} is below the {booked} members already booked")
    ids = [body.primary_instructor_id] + [u.id for u in s.co_instructors]
    clashes = find_conflicts(db, starts, duration, body.room_id, ids, exclude_id=s.id)
    if clashes:
        raise HTTPException(409, "; ".join(clashes))
    s.class_id, s.starts_at, s.duration_min, s.capacity = cls.id, starts, duration, capacity
    s.room_id, s.primary_instructor_id = body.room_id, body.primary_instructor_id
    db.commit()
    return serialize(s)


@router.delete("/{session_id}", status_code=204)
def delete_session(session_id: int, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    s = db.get(ClassSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")
    has_bookings = db.scalar(select(func.count()).select_from(Booking).where(Booking.session_id == s.id))
    if has_bookings:
        raise HTTPException(409, "Session has bookings; booking history is immutable, so it cannot be deleted")
    db.delete(s)
    db.commit()


@router.post("/{session_id}/co-instructors/{instructor_id}", status_code=201)
def add_co_instructor(session_id: int, instructor_id: int, db: Session = Depends(get_db),
                      _: User = Depends(require_staff)):
    s = db.get(ClassSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")
    inst = db.get(User, instructor_id)
    if not inst or inst.role != Role.instructor:
        raise HTTPException(422, "Co-instructor must be a user with the instructor role")
    if instructor_id == s.primary_instructor_id:
        raise HTTPException(409, "This instructor is already the primary instructor")
    if instructor_id in {u.id for u in s.co_instructors}:
        raise HTTPException(409, "This instructor is already a co-instructor")
    clashes = find_conflicts(db, s.starts_at, s.duration_min, s.room_id, [instructor_id],
                             exclude_id=s.id)
    clashes = [c for c in clashes if not c.startswith("Room ")]
    if clashes:
        raise HTTPException(409, "; ".join(clashes))
    s.co_instructors.append(inst)
    db.commit()
    return serialize(s)


@router.delete("/{session_id}/co-instructors/{instructor_id}")
def remove_co_instructor(session_id: int, instructor_id: int, db: Session = Depends(get_db),
                         _: User = Depends(require_staff)):
    s = db.get(ClassSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")
    match = [u for u in s.co_instructors if u.id == instructor_id]
    if not match:
        raise HTTPException(404, "This instructor is not a co-instructor on this session")
    s.co_instructors.remove(match[0])
    db.commit()
    return serialize(s)
