from tests.helpers import CLASS_ID, INSTR_A, INSTR_B, ROOM_A, ROOM_B
import random
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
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
    r = c.post("/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.text
    return c


staff = login("staff@pulsestudio.com", "Staff123!")
asha = login("asha@pulsestudio.com", "Teach123!")
dev = login("dev@pulsestudio.com", "Teach123!")


def make_session(capacity):
    r = None
    for _ in range(15):
        d = datetime.now() + timedelta(days=random.randint(20, 600))
        start = d.replace(hour=random.randint(6, 20), minute=0, second=0, microsecond=0)
        r = staff.post("/sessions", json={"class_id": CLASS_ID, "starts_at": start.isoformat(),
                                          "room_id": ROOM_A, "primary_instructor_id": INSTR_A,
                                          "capacity": capacity})
        if r.status_code == 201:
            return r.json()
    raise SystemExit("could not find a free slot: " + r.text)


def make_member(expires="2030-01-01"):
    r = staff.post("/members", json={"name": "Test " + uuid.uuid4().hex[:6],
                                     "email": f"t{uuid.uuid4().hex[:10]}@pulsestudio.com",
                                     "membership_expires_on": expires})
    assert r.status_code == 201, r.text
    return r.json()


def book(m, s, client=None):
    return (client or staff).post("/bookings", json={"member_id": m["id"], "session_id": s["id"]})


print("--- lifecycle")
s = make_session(2)
m1, m2, m3, expired = make_member(), make_member(), make_member(), make_member("2020-01-01")
r1, r2, r3 = book(m1, s), book(m2, s), book(m3, s)
check("1st booking is booked", r1.status_code == 201 and r1.json()["status"] == "booked", r1.text)
check("2nd booking is booked", r2.json()["status"] == "booked", r2.text)
check("3rd booking is waitlisted", r3.json()["status"] == "waitlisted", r3.text)
b1, b2, b3 = r1.json()["id"], r2.json()["id"], r3.json()["id"]

r = book(expired, s)
check("expired membership rejected", r.status_code == 409 and "expired" in r.text, r.text)
r = book(m1, s)
check("duplicate active booking rejected", r.status_code == 409, r.text)
r = asha.post("/bookings", json={"member_id": m1["id"], "session_id": s["id"]})
check("instructor cannot create bookings (403)", r.status_code == 403, r.text)

r = staff.post(f"/bookings/{b1}/cancel")
check("cancel booked works", r.status_code == 200 and r.json()["status"] == "cancelled", r.text)
r = staff.get(f"/bookings/{b3}")
check("waitlisted member auto-promoted to booked", r.json()["status"] == "booked", r.text)
r = staff.post(f"/bookings/{b1}/cancel")
check("cancelling a cancelled booking rejected", r.status_code == 409, r.text)
r = staff.post(f"/bookings/{b2}/attendance", json={"status": "attended"})
check("attendance before start rejected", r.status_code == 409, r.text)

ev = staff.get(f"/bookings/{b3}/events").json()
check("promoted booking has 2 events", len(ev) == 2, str(ev))
check("promotion event is by System, waitlisted->booked",
      len(ev) == 2 and ev[1]["actor_name"] == "System"
      and ev[1]["old_status"] == "waitlisted" and ev[1]["new_status"] == "booked", str(ev))
r = staff.post(f"/bookings/{b3}/notes", json={"note": "Called member to confirm"})
check("staff can add a note", r.status_code == 201, r.text)
r = asha.post(f"/bookings/{b3}/notes", json={"note": "nope"})
check("instructor cannot add notes (403)", r.status_code == 403, r.text)
check("note shows in timeline", len(staff.get(f"/bookings/{b3}/events").json()) == 3)
check("Asha can read her session's booking", asha.get(f"/bookings/{b2}").status_code == 200)
check("Dev cannot read it (403)", dev.get(f"/bookings/{b2}").status_code == 403)

print("--- after the session starts (moved into the past directly in the DB)")
with SessionLocal() as db:
    db.execute(text("update sessions set starts_at = now() - interval '2 hours' where id = :i"),
               {"i": s["id"]})
    db.commit()
r = dev.post(f"/bookings/{b2}/attendance", json={"status": "attended"})
check("other instructor cannot mark attendance (403)", r.status_code == 403, r.text)
r = asha.post(f"/bookings/{b2}/attendance", json={"status": "attended"})
check("own instructor marks attended", r.status_code == 200 and r.json()["status"] == "attended", r.text)
r = asha.post(f"/bookings/{b2}/attendance", json={"status": "no_show"})
check("attended -> no_show rejected (final)", r.status_code == 409, r.text)
r = staff.post(f"/bookings/{b3}/cancel")
check("cancel after start rejected", r.status_code == 409, r.text)
r = book(make_member(), s)
check("booking a started session rejected", r.status_code == 409, r.text)
r = asha.post(f"/bookings/{b3}/attendance", json={"status": "no_show"})
check("booked -> no_show works", r.status_code == 200 and r.json()["status"] == "no_show", r.text)

print("--- concurrency: 6 simultaneous requests for 1 spot")
s2 = make_session(1)
people = [make_member() for _ in range(6)]


def attempt(m):
    c = httpx.Client(base_url=BASE, cookies=staff.cookies)
    r = c.post("/bookings", json={"member_id": m["id"], "session_id": s2["id"]})
    return r.json().get("status", r.status_code)


with ThreadPoolExecutor(6) as ex:
    results = list(ex.map(attempt, people))
check("exactly 1 booked (no overbooking)", results.count("booked") == 1, str(results))
check("5 waitlisted", results.count("waitlisted") == 5, str(results))

print()
print("ALL PASSED" if not failures else f"{len(failures)} FAILED: {failures}")
sys.exit(1 if failures else 0)
