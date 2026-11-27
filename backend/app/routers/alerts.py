from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import require_staff
from app.models import AlertDismissal, Member, User
from app.timeutil import STUDIO_TZ

router = APIRouter(prefix="/alerts", tags=["alerts"])

WINDOW_DAYS = 7


def _active_query(today):
    """Within the window (or already expired) and not dismissed for the CURRENT expiry date."""
    return (select(Member)
            .outerjoin(AlertDismissal, and_(
                AlertDismissal.member_id == Member.id,
                AlertDismissal.dismissed_expiry_date == Member.membership_expires_on))
            .where(Member.membership_expires_on <= today + timedelta(days=WINDOW_DAYS),
                   AlertDismissal.member_id.is_(None)))


def _today():
    return datetime.now(STUDIO_TZ).date()


@router.get("/expiry")
def list_alerts(db: Session = Depends(get_db), _: User = Depends(require_staff)):
    today = _today()
    rows = db.scalars(_active_query(today).order_by(Member.membership_expires_on, Member.id)).all()
    return {"count": len(rows),
            "items": [{"member_id": m.id, "name": m.name, "email": m.email,
                       "membership_expires_on": m.membership_expires_on,
                       "days_left": (m.membership_expires_on - today).days,
                       "expired": m.membership_expires_on < today} for m in rows]}


@router.get("/expiry/count")
def alert_count(db: Session = Depends(get_db), _: User = Depends(require_staff)):
    q = _active_query(_today()).subquery()
    return {"count": db.scalar(select(func.count()).select_from(q)) or 0}


@router.post("/expiry/{member_id}/dismiss")
def dismiss(member_id: int, db: Session = Depends(get_db), user: User = Depends(require_staff)):
    m = db.get(Member, member_id)
    if not m:
        raise HTTPException(404, "Member not found")
    if m.membership_expires_on > _today() + timedelta(days=WINDOW_DAYS):
        raise HTTPException(409, "This member has no active expiry alert")
    db.execute(insert(AlertDismissal).values(
        member_id=m.id, dismissed_expiry_date=m.membership_expires_on, dismissed_by=user.id
    ).on_conflict_do_nothing())
    db.commit()
    return {"ok": True}
