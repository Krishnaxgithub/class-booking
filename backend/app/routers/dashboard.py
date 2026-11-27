from datetime import datetime, time, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import require_staff
from app.models import Booking, BookingStatus, ClassSession, StudioClass, User
from app.timeutil import STUDIO_TZ

router = APIRouter(prefix="/dashboard", tags=["dashboard"])

WEEKS = 8


def _utc(d):
    """Studio-local midnight of date d, as a UTC datetime."""
    return datetime.combine(d, time.min, tzinfo=STUDIO_TZ).astimezone(timezone.utc)


@router.get("")
def dashboard(db: Session = Depends(get_db), _: User = Depends(require_staff)):
    now = datetime.now(timezone.utc)
    today = datetime.now(STUDIO_TZ).date()
    day_start, day_end = _utc(today), _utc(today + timedelta(days=1))
    week_start = today - timedelta(days=today.weekday())

    sessions_today = db.scalar(select(func.count()).select_from(ClassSession).where(
        ClassSession.starts_at >= day_start, ClassSession.starts_at < day_end)) or 0
    bookings_today = db.scalar(select(func.count()).select_from(Booking).where(
        Booking.created_at >= day_start, Booking.created_at < day_end)) or 0
    no_shows_week = db.scalar(
        select(func.count()).select_from(Booking).join(ClassSession, Booking.session_id == ClassSession.id)
        .where(Booking.status == BookingStatus.no_show,
               ClassSession.starts_at >= _utc(week_start),
               ClassSession.starts_at < _utc(week_start + timedelta(days=7)))) or 0
    waitlisted_members = db.scalar(
        select(func.count(func.distinct(Booking.member_id)))
        .join(ClassSession, Booking.session_id == ClassSession.id)
        .where(Booking.status == BookingStatus.waitlisted, ClassSession.starts_at > now)) or 0

    by_status = {s.value: 0 for s in BookingStatus}
    for status, n in db.execute(select(Booking.status, func.count()).group_by(Booking.status)):
        by_status[status.value] = n

    by_class = [{"class_id": cid, "title": title, "count": n} for cid, title, n in db.execute(
        select(StudioClass.id, StudioClass.title, func.count(Booking.id))
        .join(ClassSession, ClassSession.class_id == StudioClass.id)
        .join(Booking, Booking.session_id == ClassSession.id)
        .group_by(StudioClass.id, StudioClass.title).order_by(func.count(Booking.id).desc()))]

    first_week = week_start - timedelta(weeks=WEEKS - 1)
    counts = {}
    rows = db.execute(
        select(ClassSession.starts_at).join(Booking, Booking.session_id == ClassSession.id)
        .where(Booking.status == BookingStatus.attended,
               ClassSession.starts_at >= _utc(first_week),
               ClassSession.starts_at < _utc(week_start + timedelta(days=7))))
    for (starts_at,) in rows:
        local = starts_at.astimezone(STUDIO_TZ).date()
        wk = local - timedelta(days=local.weekday())
        counts[wk] = counts.get(wk, 0) + 1
    weekly = [{"week_start": (first_week + timedelta(weeks=i)).isoformat(),
               "attended": counts.get(first_week + timedelta(weeks=i), 0)} for i in range(WEEKS)]

    return {"sessions_today": sessions_today, "bookings_today": bookings_today,
            "no_shows_this_week": no_shows_week, "members_waitlisted": waitlisted_members,
            "bookings_by_status": by_status, "bookings_by_class": by_class,
            "weekly_attendance": weekly}
