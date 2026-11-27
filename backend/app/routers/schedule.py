from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.conflicts import find_conflicts
from app.db import get_db
from app.deps import require_staff
from app.models import ClassSession, Role, Room, StudioClass, User
from app.routers.sessions import serialize
from app.timeutil import has_started, local_label, to_utc

router = APIRouter(prefix="/schedule", tags=["schedule"])

MAX_DAYS = 366
MAX_CANDIDATES = 200


class GenerateIn(BaseModel):
    class_id: int
    primary_instructor_id: int
    room_id: int
    start_time: time                       # studio-local wall clock, e.g. "07:00"
    weekdays: list[int] = Field(min_length=1)   # Monday=0 ... Sunday=6
    start_date: date
    end_date: date
    duration_min: int | None = Field(default=None, gt=0, le=600)
    capacity: int | None = Field(default=None, gt=0, le=500)


@router.post("/generate")
def generate(body: GenerateIn, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    if any(d < 0 or d > 6 for d in body.weekdays):
        raise HTTPException(422, "weekdays must be numbers 0 (Monday) to 6 (Sunday)")
    if body.end_date < body.start_date:
        raise HTTPException(422, "end_date must not be before start_date")
    if (body.end_date - body.start_date).days > MAX_DAYS:
        raise HTTPException(422, f"Date range cannot be longer than {MAX_DAYS} days")
    days = set(body.weekdays)
    dates = [body.start_date + timedelta(days=i)
             for i in range((body.end_date - body.start_date).days + 1)
             if (body.start_date + timedelta(days=i)).weekday() in days]
    if len(dates) > MAX_CANDIDATES:
        raise HTTPException(422, f"That pattern makes {len(dates)} sessions; the limit is {MAX_CANDIDATES}")

    cls = db.get(StudioClass, body.class_id)
    if not cls:
        raise HTTPException(404, "Class not found")
    if cls.archived_at is not None:
        raise HTTPException(409, "Class is archived; restore it before scheduling sessions")
    if not db.get(Room, body.room_id):
        raise HTTPException(404, "Room not found")
    inst = db.get(User, body.primary_instructor_id)
    if not inst or inst.role != Role.instructor:
        raise HTTPException(422, "Primary instructor must be a user with the instructor role")

    duration = body.duration_min or cls.default_duration_min
    capacity = body.capacity or cls.default_capacity

    # One generator run at a time, so two runs cannot both pass the conflict check.
    db.execute(text("select pg_advisory_xact_lock(7001)"))

    created, skipped = [], []
    for d in dates:
        starts = to_utc(datetime.combine(d, body.start_time))
        if has_started(starts):
            skipped.append({"date": d.isoformat(), "starts_at_local": local_label(starts),
                            "reasons": ["Date is in the past"]})
            continue
        clashes = find_conflicts(db, starts, duration, body.room_id, [body.primary_instructor_id])
        if clashes:
            skipped.append({"date": d.isoformat(), "starts_at_local": local_label(starts),
                            "reasons": clashes})
            continue
        s = ClassSession(class_id=cls.id, starts_at=starts, duration_min=duration,
                         capacity=capacity, room_id=body.room_id,
                         primary_instructor_id=body.primary_instructor_id)
        db.add(s)
        db.flush()  # so the next date's conflict check sees this session
        created.append(s)

    db.commit()
    return {"created_count": len(created), "skipped_count": len(skipped),
            "created": [serialize(s) for s in created], "skipped": skipped}
