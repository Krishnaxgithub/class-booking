import csv
import io

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.booking_service import can_access
from app.db import get_db
from app.deps import require_any
from app.models import Booking, ClassSession, Member, User

router = APIRouter(prefix="/sessions", tags=["exports"])


def safe(value) -> str:
    """Stop spreadsheet formula injection: prefix risky leading characters."""
    s = "" if value is None else str(value)
    return "'" + s if s and s[0] in "=+-@\t\r" else s


@router.get("/{session_id}/attendance.csv")
def attendance_csv(session_id: int, db: Session = Depends(get_db), user: User = Depends(require_any)):
    s = db.get(ClassSession, session_id)
    if not s:
        raise HTTPException(404, "Session not found")
    if not can_access(user, s):
        raise HTTPException(403, "This is not one of your sessions")
    rows = db.execute(select(Booking, Member).join(Member, Booking.member_id == Member.id)
                      .where(Booking.session_id == s.id).order_by(Booking.id)).all()
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["booking_id", "member_id", "member_name", "member_email", "status", "booked_at_utc"])
    for b, m in rows:
        w.writerow([b.id, m.id, safe(m.name), safe(m.email), b.status.value,
                    b.created_at.isoformat()])
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="session-{s.id}-attendance.csv"'})
