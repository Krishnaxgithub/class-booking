from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import (Booking, BookingEvent, BookingStatus, ClassSession,
                        EventType, Member, Role, User)
from app.timeutil import STUDIO_TZ, has_started

S = BookingStatus

# The single source of truth for allowed transitions.
# waitlisted -> booked is only ever done by automatic promotion.
ALLOWED = {
    S.booked: {S.cancelled, S.attended, S.no_show},
    S.waitlisted: {S.cancelled, S.booked},
    S.cancelled: set(),
    S.attended: set(),
    S.no_show: set(),
}


def can_access(user: User, session: ClassSession) -> bool:
    if user.role == Role.staff:
        return True
    return user.id == session.primary_instructor_id or user.id in {
        u.id for u in session.co_instructors}


def change_status(db: Session, booking: Booking, new: BookingStatus,
                  actor_id: int | None, note: str | None = None) -> None:
    old = booking.status
    if new not in ALLOWED[old]:
        if not ALLOWED[old]:
            raise HTTPException(409, f"A {old.value} booking is final and cannot be changed")
        raise HTTPException(409, f"A booking cannot go from {old.value} to {new.value}")
    booking.status = new
    db.add(BookingEvent(booking_id=booking.id, event_type=EventType.status_change,
                        old_status=old.value, new_status=new.value,
                        actor_user_id=actor_id, note=note))


def _lock_session(db: Session, session_id: int) -> ClassSession:
    s = db.execute(select(ClassSession).where(ClassSession.id == session_id)
                   .with_for_update()).scalar_one_or_none()
    if not s:
        raise HTTPException(404, "Session not found")
    return s


def _count_booked(db: Session, session_id: int) -> int:
    return db.scalar(select(func.count()).select_from(Booking).where(
        Booking.session_id == session_id, Booking.status == S.booked)) or 0


def create_booking(db: Session, member_id: int, session_id: int, actor_id: int) -> Booking:
    s = _lock_session(db, session_id)
    member = db.get(Member, member_id)
    if not member:
        raise HTTPException(404, "Member not found")
    today = datetime.now(STUDIO_TZ).date()
    if member.membership_expires_on < today:
        raise HTTPException(409, f"Cannot book: membership expired on {member.membership_expires_on}")
    if has_started(s.starts_at):
        raise HTTPException(409, "Cannot book: this session has already started")
    existing = db.scalar(select(Booking.id).where(
        Booking.member_id == member_id, Booking.session_id == session_id,
        Booking.status.in_([S.booked, S.waitlisted])))
    if existing:
        raise HTTPException(409, "This member already has an active booking for this session")
    status = S.booked if _count_booked(db, session_id) < s.capacity else S.waitlisted
    booking = Booking(member_id=member_id, session_id=session_id, status=status)
    try:
        db.add(booking)
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "This member already has an active booking for this session")
    db.add(BookingEvent(booking_id=booking.id, event_type=EventType.created,
                        old_status=None, new_status=status.value, actor_user_id=actor_id))
    db.commit()
    return booking


def _promote_next(db: Session, s: ClassSession) -> None:
    if _count_booked(db, s.id) >= s.capacity:
        return
    nxt = db.scalars(select(Booking).where(
        Booking.session_id == s.id, Booking.status == S.waitlisted
    ).order_by(Booking.id).limit(1)).first()
    if nxt:
        change_status(db, nxt, S.booked, None, "Promoted automatically from the waitlist")


def cancel_booking(db: Session, booking_id: int, actor_id: int) -> Booking:
    first = db.get(Booking, booking_id)
    if not first:
        raise HTTPException(404, "Booking not found")
    s = _lock_session(db, first.session_id)
    db.refresh(first)  # re-read after the lock so we see the latest status
    if has_started(s.starts_at):
        raise HTTPException(409, "Cannot cancel: the session has already started")
    was_booked = first.status == S.booked
    change_status(db, first, S.cancelled, actor_id)
    if was_booked:
        _promote_next(db, s)  # same transaction as the cancel
    db.commit()
    return first


def mark_attendance(db: Session, booking_id: int, new: BookingStatus, actor_id: int) -> Booking:
    first = db.get(Booking, booking_id)
    if not first:
        raise HTTPException(404, "Booking not found")
    s = _lock_session(db, first.session_id)
    db.refresh(first)
    if new not in (S.attended, S.no_show):
        raise HTTPException(422, "Attendance must be marked as attended or no_show")
    if not has_started(s.starts_at):
        raise HTTPException(409, "Attendance can only be marked after the session has started")
    change_status(db, first, new, actor_id)
    db.commit()
    return first
