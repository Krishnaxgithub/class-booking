from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app import booking_service as svc
from app.db import get_db
from app.deps import require_any, require_staff
from app.models import (Booking, BookingEvent, BookingStatus, ClassSession, EventType,
                        Member, Role, SessionInstructor, User)

router = APIRouter(prefix="/bookings", tags=["bookings"])


class BookingIn(BaseModel):
    member_id: int
    session_id: int


class AttendanceIn(BaseModel):
    status: Literal["attended", "no_show"]


class NoteIn(BaseModel):
    note: str = Field(min_length=1, max_length=2000)


def serialize(b: Booking) -> dict:
    return {
        "id": b.id,
        "member_id": b.member_id,
        "member_name": b.member.name,
        "member_email": b.member.email,
        "session_id": b.session_id,
        "status": b.status.value,
        "created_at": b.created_at,
    }


def _load(db: Session, booking_id: int, user: User) -> Booking:
    b = db.get(Booking, booking_id)
    if not b:
        raise HTTPException(404, "Booking not found")
    if not svc.can_access(user, b.session):
        raise HTTPException(403, "This booking is not on one of your sessions")
    return b


SORTS = {
    "created_at": Booking.created_at,
    "member_name": Member.name,
    "status": Booking.status,
    "session_start": ClassSession.starts_at,
}


@router.get("")
def search_bookings(
    q: str | None = None,
    class_id: int | None = None,
    session_id: int | None = None,
    status: BookingStatus | None = None,
    sort: str = "created_at",
    order: Literal["asc", "desc"] = "desc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(require_any),
):
    if sort not in SORTS:
        raise HTTPException(422, f"sort must be one of: {', '.join(SORTS)}")
    base = (select(Booking).join(Member, Booking.member_id == Member.id)
            .join(ClassSession, Booking.session_id == ClassSession.id))
    if user.role == Role.instructor:
        mine = select(SessionInstructor.session_id).where(SessionInstructor.instructor_id == user.id)
        base = base.where(or_(ClassSession.primary_instructor_id == user.id,
                              ClassSession.id.in_(mine)))
    if q:
        like = f"%{q.strip()}%"
        base = base.where(or_(Member.name.ilike(like), Member.email.ilike(like)))
    if class_id:
        base = base.where(ClassSession.class_id == class_id)
    if session_id:
        base = base.where(Booking.session_id == session_id)
    if status:
        base = base.where(Booking.status == status)

    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    col = SORTS[sort]
    col = col.asc() if order == "asc" else col.desc()
    rows = db.scalars(base.order_by(col, Booking.id.desc())
                      .limit(page_size).offset((page - 1) * page_size)).all()
    return {"total": total, "page": page, "page_size": page_size,
            "items": [serialize(b) | {"class_title": b.session.studio_class.title,
                                      "session_starts_at": b.session.starts_at} for b in rows]}


@router.post("", status_code=201)
def create_booking(body: BookingIn, db: Session = Depends(get_db), user: User = Depends(require_staff)):
    return serialize(svc.create_booking(db, body.member_id, body.session_id, user.id))


@router.get("/{booking_id}")
def get_booking(booking_id: int, db: Session = Depends(get_db), user: User = Depends(require_any)):
    return serialize(_load(db, booking_id, user))


@router.post("/{booking_id}/cancel")
def cancel(booking_id: int, db: Session = Depends(get_db), user: User = Depends(require_staff)):
    return serialize(svc.cancel_booking(db, booking_id, user.id))


@router.post("/{booking_id}/attendance")
def attendance(booking_id: int, body: AttendanceIn, db: Session = Depends(get_db),
               user: User = Depends(require_any)):
    _load(db, booking_id, user)  # instructors only for their own sessions
    return serialize(svc.mark_attendance(db, booking_id, BookingStatus(body.status), user.id))


@router.post("/{booking_id}/notes", status_code=201)
def add_note(booking_id: int, body: NoteIn, db: Session = Depends(get_db),
             user: User = Depends(require_staff)):
    b = db.get(Booking, booking_id)
    if not b:
        raise HTTPException(404, "Booking not found")
    db.add(BookingEvent(booking_id=b.id, event_type=EventType.note,
                        actor_user_id=user.id, note=body.note))
    db.commit()
    return {"ok": True}


@router.get("/{booking_id}/events")
def events(booking_id: int, db: Session = Depends(get_db), user: User = Depends(require_any)):
    b = _load(db, booking_id, user)
    rows = db.scalars(select(BookingEvent).where(BookingEvent.booking_id == b.id)
                      .order_by(BookingEvent.id)).all()
    out = []
    for e in rows:
        actor = db.get(User, e.actor_user_id) if e.actor_user_id else None
        out.append({"id": e.id, "event_type": e.event_type.value, "old_status": e.old_status,
                    "new_status": e.new_status, "actor_user_id": e.actor_user_id,
                    "actor_name": actor.name if actor else "System",
                    "note": e.note, "created_at": e.created_at})
    return out
