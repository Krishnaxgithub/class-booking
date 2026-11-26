from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from app.config import settings

STUDIO_TZ = ZoneInfo(settings.studio_timezone)


def to_utc(dt: datetime) -> datetime:
    """Naive input is read as studio-local time; aware input is converted."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=STUDIO_TZ)
    return dt.astimezone(timezone.utc)


def session_end(starts_at: datetime, duration_min: int) -> datetime:
    return starts_at + timedelta(minutes=duration_min)


def has_started(starts_at: datetime) -> bool:
    """The rule for 'session time has passed': now >= start, compared in UTC."""
    return datetime.now(timezone.utc) >= starts_at


def local_label(dt: datetime) -> str:
    return dt.astimezone(STUDIO_TZ).strftime("%d %b %H:%M")
