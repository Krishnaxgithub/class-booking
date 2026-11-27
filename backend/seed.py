import random
import sys
from datetime import datetime, time, timedelta, timezone

from sqlalchemy import func, select, text

from app.db import SessionLocal
from app.models import (AlertDismissal, Booking, BookingEvent, BookingStatus, ClassSession,
                        EventType, Member, Role, Room, StudioClass, User)
from app.security import hash_password
from app.timeutil import STUDIO_TZ

S = BookingStatus
UTC = timezone.utc
rng = random.Random(42)

USERS = [
    ("staff", "Studio Admin", "staff@pulsestudio.com", "Staff123!", Role.staff),
    ("asha", "Asha Rao", "asha@pulsestudio.com", "Teach123!", Role.instructor),
    ("dev", "Dev Malhotra", "dev@pulsestudio.com", "Teach123!", Role.instructor),
    ("meera", "Meera Iyer", "meera@pulsestudio.com", "Teach123!", Role.instructor),
]
ROOMS = {"A": "Studio A", "B": "Studio B", "M": "Mat Room"}
CLASSES = {
    "vinyasa": ("Morning Vinyasa", "Flowing yoga to start the day.", "Yoga", 60, 12),
    "hiit": ("Power HIIT", "High-intensity interval training.", "Fitness", 45, 15),
    "hiphop": ("Hip-Hop Basics", "Foundations of hip-hop choreography.", "Dance", 60, 20),
    "contemp": ("Contemporary Flow", "Expressive contemporary dance.", "Dance", 75, 10),
    "pilates": ("Pilates Core", "Mat pilates for core strength.", "Pilates", 50, 8),
}
# (weekday Mon=0, (hour, minute), class, instructor, room, co-instructors, capacity override)
TEMPLATE = [
    (0, (7, 0), "vinyasa", "asha", "A", [], None),
    (0, (18, 30), "hiit", "dev", "M", [], None),
    (1, (19, 0), "hiphop", "meera", "B", [], None),
    (2, (7, 0), "vinyasa", "asha", "A", ["meera"], None),
    (2, (18, 0), "pilates", "meera", "A", [], None),
    (3, (18, 30), "hiit", "dev", "M", [], None),
    (4, (19, 0), "contemp", "meera", "B", [], None),
    (5, (10, 0), "hiphop", "dev", "B", [], 16),
    (5, (11, 30), "vinyasa", "asha", "A", ["dev"], None),
]
FIRST = ["Aarav", "Diya", "Kabir", "Isha", "Rohan", "Ananya", "Vikram", "Neha", "Arjun", "Priya",
         "Sameer", "Tara", "Nikhil", "Riya", "Karan", "Sana", "Yash", "Meghna", "Rahul", "Zoya"]
LAST = ["Sharma", "Verma", "Gupta", "Singh", "Mehta", "Kapoor", "Nair", "Reddy", "Joshi", "Bose",
        "Khan", "Das", "Chopra", "Menon", "Pillai", "Saxena", "Bhatt", "Rao", "Sethi", "Dutta"]
NOTES = ["Prefers the back row", "Asked about the 10-class pack",
         "Referred by another member", "Will arrive a few minutes late"]


def local_dt(d, hm):
    return datetime.combine(d, time(*hm), tzinfo=STUDIO_TZ).astimezone(UTC)


def run(reset):
    now = datetime.now(UTC)
    today = datetime.now(STUDIO_TZ).date()
    with SessionLocal() as db:
        if reset:
            db.execute(text("TRUNCATE booking_events, alert_dismissals, bookings, "
                            "session_instructors, sessions, members, rooms, classes, users "
                            "RESTART IDENTITY CASCADE"))
            db.commit()
        elif db.scalar(select(User.id).limit(1)) or db.scalar(select(StudioClass.id).limit(1)):
            print("Database already has data. Run with --reset to wipe it and reseed.")
            return

        users = {}
        for key, name, email, pw, role in USERS:
            users[key] = User(name=name, email=email, password_hash=hash_password(pw), role=role)
        rooms = {k: Room(name=n) for k, n in ROOMS.items()}
        classes = {k: StudioClass(title=t, description=d, discipline=disc,
                                  default_duration_min=dur, default_capacity=cap)
                   for k, (t, d, disc, dur, cap) in CLASSES.items()}
        retro = StudioClass(title="Retro Aerobics", description="Archived demo class.",
                            discipline="Fitness", default_duration_min=45, default_capacity=20,
                            archived_at=now)
        db.add_all(list(users.values()) + list(rooms.values()) + list(classes.values()) + [retro])
        db.flush()
        staff_id = users["staff"].id

        offsets = [-10, -3, 1, 2, 3, 5, 7]   # first 7 members: expiry alerts
        members = []
        for i in range(40):
            first, last = FIRST[i % 20], LAST[(3 * i + i // 20) % 20]
            off = offsets[i] if i < len(offsets) else rng.randint(30, 400)
            members.append(Member(name=f"{first} {last}",
                                  email=f"{first}.{last}@members.pulsestudio.com".lower(),
                                  membership_expires_on=today + timedelta(days=off)))
        db.add_all(members)
        db.flush()
        dismissed = members[5]   # expires in 5 days, alert already dismissed
        db.add(AlertDismissal(member_id=dismissed.id,
                              dismissed_expiry_date=dismissed.membership_expires_on,
                              dismissed_by=staff_id))

        sessions = []
        first_day = today - timedelta(days=56)
        for n in range(56 + 21 + 1):
            d = first_day + timedelta(days=n)
            for wd, hm, ckey, ikey, rkey, cos, cap in TEMPLATE:
                if d.weekday() != wd:
                    continue
                c = classes[ckey]
                s = ClassSession(class_id=c.id, starts_at=local_dt(d, hm),
                                 duration_min=c.default_duration_min,
                                 capacity=cap or c.default_capacity,
                                 room_id=rooms[rkey].id, primary_instructor_id=users[ikey].id)
                s.co_instructors = [users[k] for k in cos]
                sessions.append(s)
        db.add_all(sessions)
        db.flush()

        def ev(b, etype, old, new, actor, at, note=None):
            db.add(BookingEvent(booking_id=b.id, event_type=etype, old_status=old, new_status=new,
                                actor_user_id=actor, note=note, created_at=at))

        for s in sessions:
            past = s.starts_at <= now
            sdate = s.starts_at.astimezone(STUDIO_TZ).date()
            pool = [m for m in members if m.membership_expires_on >= sdate]
            rng.shuffle(pool)
            lo, hi = (0.5, 1.0) if past else (0.4, 1.4)
            n = min(len(pool), max(2, round(s.capacity * rng.uniform(lo, hi))))
            picks = []
            for m in pool[:n]:
                if not past and rng.random() < 0.12:
                    created = now - timedelta(minutes=rng.randint(41, 200))   # "today" bookings
                elif past:
                    created = s.starts_at - timedelta(days=rng.uniform(0.3, 5))
                else:
                    created = now - timedelta(hours=rng.uniform(6, 120))
                picks.append((created, m))
            picks.sort(key=lambda p: p[0])

            rows = []
            for i, (created, m) in enumerate(picks):
                status = S.booked if i < s.capacity else S.waitlisted
                rows.append(Booking(member_id=m.id, session_id=s.id, status=status,
                                    created_at=created))
            extra = None
            if past and len(pool) > n and rng.random() < 0.3:
                extra = Booking(member_id=pool[n].id, session_id=s.id, status=S.cancelled,
                                created_at=s.starts_at - timedelta(days=rng.uniform(1, 4)))
            db.add_all(rows + ([extra] if extra else []))
            db.flush()

            booked_rows = []
            for (created, m), b in zip(picks, rows):
                ev(b, EventType.created, None, b.status.value, staff_id, created)
                if rng.random() < 0.06:
                    ev(b, EventType.note, None, None, staff_id, created + timedelta(minutes=1),
                       rng.choice(NOTES))
                if past and b.status == S.booked:
                    final = S.attended if rng.random() < 0.85 else S.no_show
                    ev(b, EventType.status_change, "booked", final.value, s.primary_instructor_id,
                       s.starts_at + timedelta(minutes=rng.randint(5, 20)))
                    b.status = final
                elif b.status == S.booked:
                    booked_rows.append(b)
            if extra:
                ev(extra, EventType.created, None, "booked", staff_id, extra.created_at)
                ev(extra, EventType.status_change, "booked", "cancelled", staff_id,
                   extra.created_at + (s.starts_at - extra.created_at) / 2)

            if not past and booked_rows:
                waiting = [b for b in rows if b.status == S.waitlisted]
                if (waiting and rng.random() < 0.4) or rng.random() < 0.1:
                    victim = rng.choice(booked_rows)
                    cancel_at = now - timedelta(minutes=20)
                    ev(victim, EventType.status_change, "booked", "cancelled", staff_id, cancel_at)
                    victim.status = S.cancelled
                    if waiting:
                        nxt = waiting[0]
                        ev(nxt, EventType.status_change, "waitlisted", "booked", None,
                           cancel_at + timedelta(seconds=1), "Promoted automatically from the waitlist")
                        nxt.status = S.booked
        db.commit()

        print("seeded:")
        for label, model in [("users", User), ("members", Member), ("sessions", ClassSession),
                             ("bookings", Booking), ("booking events", BookingEvent)]:
            print(f"  {label}: {db.scalar(select(func.count()).select_from(model))}")


if __name__ == "__main__":
    run("--reset" in sys.argv)
