from tests.helpers import INSTR_A, ROOM_A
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
    r = c.post("/auth/login", json={"email": email, "password": pw})
    assert r.status_code == 200, r.text
    return c


staff = login("staff@pulsestudio.com", "Staff123!")
asha = login("asha@pulsestudio.com", "Teach123!")


def new_class(capacity=7, duration=45):
    r = staff.post("/classes", json={"title": "Test " + uuid.uuid4().hex[:6], "description": "",
                                     "discipline": "Test", "default_duration_min": duration,
                                     "default_capacity": capacity})
    assert r.status_code == 201, r.text
    return r.json()


def make_session(class_id, capacity=None):
    r = None
    for _ in range(15):
        d = datetime.now() + timedelta(days=random.randint(20, 600))
        start = d.replace(hour=random.randint(6, 20), minute=0, second=0, microsecond=0)
        body = {"class_id": class_id, "starts_at": start.isoformat(),
                "room_id": ROOM_A, "primary_instructor_id": INSTR_A}
        if capacity:
            body["capacity"] = capacity
        r = staff.post("/sessions", json=body)
        if r.status_code == 201:
            return r.json()
    raise SystemExit("could not find a free slot: " + r.text)


def make_member():
    r = staff.post("/members", json={"name": "Test " + uuid.uuid4().hex[:6],
                                     "email": f"t{uuid.uuid4().hex[:10]}@pulsestudio.com",
                                     "membership_expires_on": "2030-01-01"})
    assert r.status_code == 201, r.text
    return r.json()


def book(m, s):
    return staff.post("/bookings", json={"member_id": m["id"], "session_id": s["id"]})


def listed(include_archived=False):
    url = "/classes?include_archived=true" if include_archived else "/classes"
    return [c["id"] for c in staff.get(url).json()]


print("--- session defaults come from the class")
cls = new_class(capacity=7, duration=45)
s = make_session(cls["id"])
check("capacity defaults from class", s["capacity"] == 7, str(s))
check("duration defaults from class", s["duration_min"] == 45, str(s))
check("instructor cannot create sessions (403)",
      asha.post("/sessions", json={"class_id": cls["id"], "starts_at": s["starts_at"],
                                   "room_id": ROOM_A, "primary_instructor_id": INSTR_A}).status_code == 403)

print("--- archive and restore")
m = make_member()
b = book(m, s).json()
check("instructor cannot archive (403)", asha.post(f"/classes/{cls['id']}/archive").status_code == 403)
check("instructor cannot create classes (403)",
      asha.post("/classes", json={"title": "x", "description": "", "discipline": "x",
                                  "default_duration_min": 30, "default_capacity": 5}).status_code == 403)
r = staff.post(f"/classes/{cls['id']}/archive")
check("archive works", r.status_code == 200 and r.json()["archived_at"] is not None, r.text)
check("archived class hidden from the default list", cls["id"] not in listed())
check("archived class shown with include_archived", cls["id"] in listed(True))
check("its session still exists", staff.get(f"/sessions/{s['id']}").status_code == 200)
check("its booking still exists", staff.get(f"/bookings/{b['id']}").status_code == 200)
r = staff.post("/sessions", json={"class_id": cls["id"], "starts_at": s["starts_at"],
                                  "room_id": ROOM_A, "primary_instructor_id": INSTR_A})
check("cannot schedule on an archived class (409)", r.status_code == 409, r.text)
check("archiving twice rejected (409)", staff.post(f"/classes/{cls['id']}/archive").status_code == 409)
r = staff.post(f"/classes/{cls['id']}/restore")
check("restore works", r.status_code == 200 and r.json()["archived_at"] is None, r.text)
check("restored class is listed again", cls["id"] in listed())
check("restoring twice rejected (409)", staff.post(f"/classes/{cls['id']}/restore").status_code == 409)

print("--- editing a session")
cap_cls = new_class()
s2 = make_session(cap_cls["id"], capacity=2)
book(make_member(), s2)
book(make_member(), s2)
edit = {"class_id": s2["class_id"], "starts_at": s2["starts_at"], "room_id": s2["room_id"],
        "primary_instructor_id": s2["primary_instructor_id"]}
r = staff.put(f"/sessions/{s2['id']}", json={**edit, "capacity": 1})
check("capacity below booked rejected (409)", r.status_code == 409 and "below" in r.text, r.text)
r = staff.put(f"/sessions/{s2['id']}", json={**edit, "capacity": 3})
check("capacity can be raised", r.status_code == 200 and r.json()["capacity"] == 3, r.text)
check("instructor cannot edit sessions (403)",
      asha.put(f"/sessions/{s2['id']}", json={**edit, "capacity": 3}).status_code == 403)

print("--- deleting a session")
r = staff.delete(f"/sessions/{s2['id']}")
check("session with bookings cannot be deleted (409)", r.status_code == 409 and "immutable" in r.text, r.text)
empty = make_session(cap_cls["id"])
check("instructor cannot delete sessions (403)", asha.delete(f"/sessions/{empty['id']}").status_code == 403)
check("empty session can be deleted", staff.delete(f"/sessions/{empty['id']}").status_code == 204)
check("deleted session is gone (404)", staff.get(f"/sessions/{empty['id']}").status_code == 404)

print("--- attendance only accepts attended or no_show")
bk = book(make_member(), s).json()
for bad in ("booked", "cancelled", "waitlisted"):
    r = staff.post(f"/bookings/{bk['id']}/attendance", json={"status": bad})
    check(f"attendance status '{bad}' rejected (422)", r.status_code == 422, r.text)

print()
print(f"{len(failures)} failed" if failures else "all passed")
sys.exit(1 if failures else 0)
