from tests.helpers import STAFF_ID, CLASS_ID, INSTR_A, INSTR_B, ROOM_A, ROOM_B
import random
import sys
import uuid
from datetime import datetime, timedelta

import httpx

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
dev = login("dev@pulsestudio.com", "Teach123!")


def make_session(instructor_id, room_id):
    r = None
    for _ in range(20):
        d = datetime.now() + timedelta(days=random.randint(20, 700))
        start = d.replace(hour=random.randint(6, 20), minute=0, second=0, microsecond=0)
        r = staff.post("/sessions", json={"class_id": CLASS_ID, "starts_at": start.isoformat(),
                                          "room_id": room_id, "primary_instructor_id": instructor_id,
                                          "capacity": 10})
        if r.status_code == 201:
            return r.json()
    raise SystemExit(r.text)


print("--- co-instructors")
s = make_session(INSTR_A, ROOM_A)
r = staff.post(f"/sessions/{s['id']}/co-instructors/{INSTR_B}")
check("staff adds co-instructor", r.status_code == 201 and len(r.json()["co_instructors"]) == 1, r.text)
r = staff.post(f"/sessions/{s['id']}/co-instructors/{INSTR_B}")
check("duplicate co-instructor rejected", r.status_code == 409, r.text)
r = staff.post(f"/sessions/{s['id']}/co-instructors/{INSTR_A}")
check("primary cannot also be co-instructor", r.status_code == 409, r.text)
r = asha.post(f"/sessions/{s['id']}/co-instructors/{INSTR_B}")
check("instructor cannot add co-instructors (403)", r.status_code == 403, r.text)
r = staff.post(f"/sessions/{s['id']}/co-instructors/{STAFF_ID}")
check("staff user cannot be co-instructor (422)", r.status_code == 422, r.text)
ids = [x["id"] for x in dev.get("/sessions").json()]
check("co-instructor sees the session in the combined list", s["id"] in ids)
check("co-instructor can open it", dev.get(f"/sessions/{s['id']}").status_code == 200)
r = staff.post("/sessions", json={"class_id": CLASS_ID, "starts_at": s["starts_at"], "room_id": ROOM_B,
                                  "primary_instructor_id": INSTR_B})
check("co-instructor slot counts as a conflict (409)",
      r.status_code == 409 and "Dev Malhotra" in r.text, r.text)
r = staff.delete(f"/sessions/{s['id']}/co-instructors/{INSTR_B}")
check("staff removes co-instructor", r.status_code == 200 and r.json()["co_instructors"] == [], r.text)
check("removed co-instructor no longer sees it",
      s["id"] not in [x["id"] for x in dev.get("/sessions").json()])

print("--- search")
tag = uuid.uuid4().hex[:6]
s1, s2 = make_session(INSTR_A, ROOM_A), make_session(INSTR_B, ROOM_B)
people = []
for i in range(5):
    r = staff.post("/members", json={"name": f"Zed{tag} {i}", "email": f"z{tag}{i}@pulsestudio.com",
                                     "membership_expires_on": "2030-01-01"})
    people.append(r.json())
for m in people[:3]:
    staff.post("/bookings", json={"member_id": m["id"], "session_id": s1["id"]})
for m in people[3:]:
    staff.post("/bookings", json={"member_id": m["id"], "session_id": s2["id"]})
first = staff.get("/bookings", params={"session_id": s1["id"]}).json()
staff.post(f"/bookings/{first['items'][0]['id']}/cancel")

r = staff.get("/bookings", params={"q": f"zed{tag}"}).json()
check("text search by name (case-insensitive)", r["total"] == 5, str(r["total"]))
r = staff.get("/bookings", params={"q": f"z{tag}2@pulse"}).json()
check("text search by email fragment", r["total"] == 1, str(r["total"]))
r = staff.get("/bookings", params={"q": f"zed{tag}", "status": "cancelled"}).json()
check("status filter", r["total"] == 1, str(r["total"]))
r = staff.get("/bookings", params={"session_id": s2["id"]}).json()
check("session filter", r["total"] == 2, str(r["total"]))
r = staff.get("/bookings", params={"q": f"zed{tag}", "page": 1, "page_size": 2}).json()
check("pagination: 2 items but total 5", len(r["items"]) == 2 and r["total"] == 5, str(r))
r = staff.get("/bookings", params={"q": f"zed{tag}", "page": 3, "page_size": 2}).json()
check("last page has the remainder", len(r["items"]) == 1, str(r))
r = staff.get("/bookings", params={"q": f"zed{tag}", "sort": "member_name", "order": "asc"}).json()
names = [i["member_name"] for i in r["items"]]
check("sort by member name asc", names == sorted(names), str(names))
r = staff.get("/bookings", params={"sort": "hacker"})
check("bad sort field rejected (422)", r.status_code == 422, r.text)
r = asha.get("/bookings", params={"q": f"zed{tag}"}).json()
check("instructor sees only own sessions' bookings", r["total"] == 3, str(r["total"]))
r = dev.get("/bookings", params={"q": f"zed{tag}"}).json()
check("other instructor sees only theirs", r["total"] == 2, str(r["total"]))

print()
print("ALL PASSED" if not failures else f"{len(failures)} FAILED: {failures}")
sys.exit(1 if failures else 0)
