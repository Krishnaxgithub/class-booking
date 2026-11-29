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
ROOMS = {"A": "Studio A", "B": "Studio B", "M": "Mat Room", "S": "Spin Room"}
CLASSES = {
    "vinyasa": ("Morning Vinyasa", "Flowing yoga to start the day.", "Yoga", 60, 12),
    "hiit": ("Power HIIT", "High-intensity interval training.", "Fitness", 45, 15),
    "hiphop": ("Hip-Hop Basics", "Foundations of hip-hop choreography.", "Dance", 60, 20),
    "contemp": ("Contemporary Flow", "Expressive contemporary dance.", "Dance", 75, 10),
    "pilates": ("Pilates Core", "Mat pilates for core strength.", "Pilates", 50, 8),
    "zumba": ("Zumba Party", "Latin-inspired dance fitness.", "Dance", 60, 25),
    "spin": ("Spin Cycle", "Indoor cycling intervals.", "Fitness", 45, 14),
}
# how full a class tends to run, as a share of capacity
POPULARITY = {"vinyasa": 0.75, "hiit": 0.95, "hiphop": 0.8, "contemp": 0.6,
              "pilates": 0.7, "zumba": 0.9, "spin": 1.0}
# (weekday Mon=0, (hour, minute), class, instructor, room, co-instructors, capacity override)
TEMPLATE = [
    (0, (6, 30), "vinyasa", "asha", "A", [], None),
    (0, (9, 30), "pilates", "meera", "M", [], None),
    (0, (12, 30), "hiit", "dev", "B", [], None),
    (0, (18, 0), "spin", "dev", "S", [], None),
    (0, (19, 0), "hiphop", "meera", "B", [], None),
    (1, (6, 30), "vinyasa", "asha", "A", [], None),
    (1, (7, 45), "hiit", "dev", "B", [], None),
    (1, (12, 15), "pilates", "meera", "M", [], None),
    (1, (18, 30), "zumba", "meera", "B", [], None),
    (1, (19, 0), "spin", "dev", "S", [], None),
    (2, (6, 30), "vinyasa", "asha", "A", ["meera"], None),
    (2, (9, 30), "contemp", "meera", "B", [], None),
    (2, (17, 45), "hiit", "dev", "M", [], None),
    (2, (18, 30), "pilates", "meera", "A", [], None),
    (2, (19, 15), "zumba", "asha", "B", [], None),
    (3, (6, 30), "vinyasa", "asha", "A", [], None),
    (3, (12, 30), "hiit", "dev", "B", [], None),
    (3, (18, 0), "spin", "dev", "S", [], None),
    (3, (18, 30), "hiphop", "meera", "B", [], None),
    (3, (19, 0), "pilates", "asha", "M", [], None),
    (4, (6, 30), "vinyasa", "asha", "A", [], None),
    (4, (9, 30), "pilates", "meera", "M", [], None),
    (4, (17, 30), "hiit", "dev", "B", [], None),
    (4, (18, 30), "contemp", "meera", "B", [], None),
    (4, (19, 0), "zumba", "asha", "A", [], None),
    (5, (8, 30), "vinyasa", "asha", "A", ["dev"], None),
    (5, (10, 0), "hiphop", "dev", "B", [], 16),
    (5, (10, 30), "spin", "meera", "S", [], None),
    (5, (11, 30), "zumba", "asha", "A", [], None),
    (6, (9, 0), "vinyasa", "asha", "A", [], None),
    (6, (17, 0), "contemp", "meera", "B", [], None),
]
FIRST = ["Aarav", "Diya", "Kabir", "Isha", "Rohan", "Ananya", "Vikram", "Neha", "Arjun", "Priya",
         "Sameer", "Tara", "Nikhil", "Riya", "Karan", "Sana", "Yash", "Meghna", "Rahul", "Zoya",
         "Aditya", "Kavya", "Rajesh", "Pooja", "Siddharth", "Anjali", "Manish", "Shreya", "Varun",
         "Ishaan", "Naina", "Tanvi", "Harsh", "Divya", "Mohit", "Simran", "Aman", "Lakshmi",
         "Gaurav", "Ritu"]
LAST = ["Sharma", "Verma", "Gupta", "Singh", "Mehta", "Kapoor", "Nair", "Reddy", "Joshi", "Bose",
        "Khan", "Das", "Chopra", "Menon", "Pillai", "Saxena", "Bhatt", "Rao", "Sethi", "Dutta",
        "Iyer", "Agarwal", "Malhotra", "Banerjee", "Kulkarni", "Desai", "Patel", "Shetty",
        "Mishra", "Thakur"]
EMAIL_DOMAINS = ["gmail.com"] * 5 + ["outlook.com", "yahoo.co.in", "icloud.com", "proton.me"]
MEMBER_COUNT = 60
NOTES = ["Prefers the back row", "Asked about the 10-class pack",
         "Referred by another member", "Will arrive a few minutes late",
         "Recovering from a knee injury, low impact please", "Paid at the front desk",
         "Birthday this week"]


def local_dt(d, hm):
    return datetime.combine(d, time(*hm), tzinfo=STUDIO_TZ).astimezone(UTC)


def member_email(first, last, used):
    while True:
        local = rng.choice([f"{first}.{last}", f"{first}{last}", f"{first}{last[0]}",
                            f"{first}.{last}{rng.randint(1, 99)}"])
        email = f"{local}@{rng.choice(EMAIL_DOMAINS)}".lower()
        if email not in used:
            used.add(email)
            return email


def target_fill(local, ckey, past, days_out, week_origin):
    """Share of capacity we aim to book for a session."""
    hour = local.hour
    tod = 1.1 if hour >= 17 else 0.7 if 11 <= hour < 15 else 0.9
    base = POPULARITY[ckey] * tod * (0.95 if local.weekday() >= 5 else 1.0)
    if past:
        week = (local.date() - week_origin).days // 7
        trend = 0.78 + 0.03 * week            # attendance grows over time
        dip = 0.7 if week == 5 else 1.0       # one quiet week
        return min(1.0, base * trend * dip * rng.uniform(0.8, 1.2))
    if days_out <= 3:
        lead = rng.uniform(0.75, 1.35)        # near-term classes oversubscribe
    elif days_out <= 10:
        lead = rng.uniform(0.3, 0.8)
    else:
        lead = rng.uniform(0.05, 0.35)
    return base * lead


def run(reset):
    now = datetime.now(UTC)
    today = datetime.now(STUDIO_TZ).date()
    day_start = local_dt(today, (0, 0))
    mins_today = max(42, int((now - day_start).total_seconds() // 60))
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
        key_of_class = {c.id: k for k, c in classes.items()}

        offsets = [-10, -3, 1, 2, 3, 5, 7]   # first 7 members: expiry alerts
        pairs = rng.sample([(f, l) for f in FIRST for l in LAST], MEMBER_COUNT)
        used_emails = set()
        members = []
        for i, (first, last) in enumerate(pairs):
            if i < len(offsets):
                off = offsets[i]
            elif i < 10:
                off = rng.randint(9, 20)     # close to expiring but outside the 7-day window
            else:
                off = rng.randint(30, 400)
            members.append(Member(name=f"{first} {last}",
                                  email=member_email(first, last, used_emails),
                                  mobile=f"+9198765{i:05d}" if i % 12 != 11 else None,
                                  membership_expires_on=today + timedelta(days=off)))
        db.add_all(members)
        db.flush()
        dismissed = members[5]   # expires in 5 days, alert already dismissed
        db.add(AlertDismissal(member_id=dismissed.id,
                              dismissed_expiry_date=dismissed.membership_expires_on,
                              dismissed_by=staff_id))

        sessions = []
        first_day = today - timedelta(days=56)
        week_origin = first_day - timedelta(days=first_day.weekday())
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
            local = s.starts_at.astimezone(STUDIO_TZ)
            sdate = local.date()
            days_out = (s.starts_at - now).total_seconds() / 86400
            pool = [m for m in members if m.membership_expires_on >= sdate]
            rng.shuffle(pool)
            fill = target_fill(local, key_of_class[s.class_id], past, days_out, week_origin)
            n = min(len(pool), max(2 if past else 1, round(s.capacity * fill)))
            if past:
                n = min(n, s.capacity)   # past sessions never keep a waitlist
            picks = []
            for m in pool[:n]:
                if past:
                    created = s.starts_at - timedelta(days=rng.uniform(0.2, 6))
                elif days_out <= 4 and rng.random() < 0.05:
                    created = now - timedelta(minutes=rng.randint(41, mins_today))   # made today
                else:
                    created = day_start - timedelta(hours=rng.uniform(1, 120))       # before today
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
                    final = S.attended if rng.random() < 0.9 else S.no_show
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
                    floor = waiting[0].created_at if waiting else victim.created_at
                    cancel_at = min(now - timedelta(minutes=1),
                                    floor + timedelta(hours=rng.uniform(1, 30)))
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
