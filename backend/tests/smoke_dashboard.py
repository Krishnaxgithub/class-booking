from tests.helpers import CLASS_ID, INSTR_A, INSTR_B, ROOM_A, ROOM_B
import random
import sys
import uuid
from datetime import datetime, timedelta

import httpx
from sqlalchemy import text

from app.db import SessionLocal

BASE = "http://localhost:8000"
failures = []


def check(label, cond, extra=""):
    print(("PASS  " if cond else "FAIL  ") + label + ("" if cond else f"  -> {extra}"))
    if not cond:
        failures.append(label)


def login(email, pw):
    c = httpx.Client(base_url=BASE)
    assert c.post("/auth/login", json={"email": email, "password": pw}).status_code == 200
    return c


staff = login("staff@pulsestudio.com", "Staff123!")
asha = login("asha@pulsestudio.com", "Teach123!")

d = staff.get("/dashboard")
check("staff can load dashboard", d.status_code == 200, d.text)
check("instructor blocked (403)", asha.get("/dashboard").status_code == 403)
check("no login blocked (401)", httpx.get(f"{BASE}/dashboard").status_code == 401)
before = d.json()
check("weekly chart has exactly 8 weeks", len(before["weekly_attendance"]) == 8, str(before["weekly_attendance"]))
check("all 5 statuses present", set(before["bookings_by_status"]) ==
      {"booked", "waitlisted", "cancelled", "attended", "no_show"})

# a session far in the future, 3 bookings: 2 booked + 1 waitlisted
r = None
for _ in range(20):
    start = (datetime.now() + timedelta(days=random.randint(1200, 4000))).replace(
        hour=random.randint(5, 22), minute=0, second=0, microsecond=0)
    r = staff.post("/sessions", json={"class_id": CLASS_ID, "starts_at": start.isoformat(), "room_id": ROOM_A,
                                      "primary_instructor_id": INSTR_A, "capacity": 2})
    if r.status_code == 201:
        break
s = r.json()
bids = []
for i in range(3):
    tag = uuid.uuid4().hex[:8]
    m = staff.post("/members", json={"name": f"Dash {tag}", "email": f"d{tag}@pulsestudio.com",
                                     "membership_expires_on": "2040-01-01"}).json()
    bids.append(staff.post("/bookings", json={"member_id": m["id"], "session_id": s["id"]}).json())
after = staff.get("/dashboard").json()
check("bookings today rose by 3", after["bookings_today"] == before["bookings_today"] + 3,
      f'{before["bookings_today"]} -> {after["bookings_today"]}')
check("waitlisted members rose by 1", after["members_waitlisted"] == before["members_waitlisted"] + 1)
check("booked count rose by 2",
      after["bookings_by_status"]["booked"] == before["bookings_by_status"]["booked"] + 2)
check("class breakdown includes Morning Vinyasa",
      any(c["title"] == "Morning Vinyasa" for c in after["bookings_by_class"]))
check("breakdown total matches status total",
      sum(c["count"] for c in after["bookings_by_class"]) == sum(after["bookings_by_status"].values()))

# move the session to 2 hours ago (today, studio time), then mark attendance
with SessionLocal() as db:
    db.execute(text("update sessions set starts_at = now() - interval '2 hours' where id = :i"), {"i": s["id"]})
    db.commit()
now_local = datetime.now()
if now_local.hour < 2:
    print("NOTE  it is before 02:00 local; 'today' checks for the moved session may fall on yesterday")
r1 = asha.post(f"/bookings/{bids[0]['id']}/attendance", json={"status": "attended"})
r2 = asha.post(f"/bookings/{bids[1]['id']}/attendance", json={"status": "no_show"})
check("attendance marked", r1.status_code == 200 and r2.status_code == 200, r1.text + r2.text)
end = staff.get("/dashboard").json()
check("sessions today rose by 1", end["sessions_today"] == after["sessions_today"] + 1,
      f'{after["sessions_today"]} -> {end["sessions_today"]}')
check("current week attended rose by 1",
      end["weekly_attendance"][-1]["attended"] == after["weekly_attendance"][-1]["attended"] + 1,
      str(end["weekly_attendance"][-2:]))
check("no-shows this week rose by 1", end["no_shows_this_week"] == after["no_shows_this_week"] + 1)
check("waitlisted-member count dropped (session started)",
      end["members_waitlisted"] == after["members_waitlisted"] - 1,
      f'{after["members_waitlisted"]} -> {end["members_waitlisted"]}')

print()
print("ALL PASSED" if not failures else f"{len(failures)} FAILED: {failures}")
sys.exit(1 if failures else 0)
