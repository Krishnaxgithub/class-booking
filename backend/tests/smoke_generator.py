from tests.helpers import CLASS_ID, INSTR_A, INSTR_B, ROOM_A, ROOM_B
import csv
import io
import random
import sys
import uuid
from datetime import date, timedelta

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

d0 = date.today() + timedelta(days=random.randint(900, 3000))
d0 += timedelta(days=(7 - d0.weekday()) % 7)   # next Monday
d1 = d0 + timedelta(days=13)                    # two weeks: 2 Mondays + 2 Wednesdays
hour = f"{random.randint(5, 22):02d}:00"
payload = {"class_id": CLASS_ID, "primary_instructor_id": INSTR_A, "room_id": ROOM_A, "start_time": hour,
           "weekdays": [0, 2], "start_date": d0.isoformat(), "end_date": d1.isoformat()}

print("--- generator")
r = staff.post("/schedule/generate", json=payload)
j = r.json()
check("creates 4 sessions (2 weeks x Mon+Wed)", r.status_code == 200 and j["created_count"] == 4, r.text)
check("no skips on a clean run", j["skipped_count"] == 0, r.text)
check("defaults come from the class", all(s["duration_min"] == 60 and s["capacity"] == 12 for s in j["created"]))
created = j["created"]

r = staff.post("/schedule/generate", json=payload).json()
check("re-running skips all 4 as conflicts", r["created_count"] == 0 and r["skipped_count"] == 4, str(r))
check("skip reasons are explained", all(s["reasons"] for s in r["skipped"]))

r = staff.post("/schedule/generate", json=payload | {"room_id": ROOM_B}).json()
check("same instructor, other room: skipped for instructor",
      r["skipped_count"] == 4 and "Asha Rao" in r["skipped"][0]["reasons"][0], str(r)[:300])
r = staff.post("/schedule/generate", json=payload | {"primary_instructor_id": INSTR_B}).json()
check("other instructor, same room: skipped for room",
      r["skipped_count"] == 4 and "Room " in r["skipped"][0]["reasons"][0], str(r)[:300])
r = staff.post("/schedule/generate", json=payload | {"primary_instructor_id": INSTR_B, "room_id": ROOM_B}).json()
check("no clash with different room and instructor: all created", r["created_count"] == 4, str(r)[:300])

past = (date.today() - timedelta(days=1)).isoformat()
r = staff.post("/schedule/generate", json=payload | {"start_date": past, "end_date": past,
                                                       "weekdays": [0, 1, 2, 3, 4, 5, 6]}).json()
check("past dates skipped", r["created_count"] == 0 and r["skipped"][0]["reasons"] == ["Date is in the past"], str(r))

r = staff.post("/schedule/generate", json=payload | {"end_date": (d0 - timedelta(days=1)).isoformat()})
check("end before start rejected (422)", r.status_code == 422, r.text)
r = staff.post("/schedule/generate", json=payload | {"weekdays": [9]})
check("bad weekday rejected (422)", r.status_code == 422, r.text)
r = staff.post("/schedule/generate", json=payload | {"end_date": (d0 + timedelta(days=500)).isoformat()})
check("range over a year rejected (422)", r.status_code == 422, r.text)
r = asha.post("/schedule/generate", json=payload)
check("instructor cannot generate (403)", r.status_code == 403, r.text)

print("--- CSV export")
sid = created[0]["id"]
tag = uuid.uuid4().hex[:6]
m = staff.post("/members", json={"name": f"=cmd{tag}", "email": f"c{tag}@pulsestudio.com",
                                 "membership_expires_on": "2035-01-01"}).json()
b = staff.post("/bookings", json={"member_id": m["id"], "session_id": sid})
check("booking created for export", b.status_code == 201, b.text)
r = staff.get(f"/sessions/{sid}/attendance.csv")
check("staff downloads CSV", r.status_code == 200 and r.headers["content-type"].startswith("text/csv"), r.text)
rows = list(csv.reader(io.StringIO(r.text)))
check("header row is correct", rows[0][:3] == ["booking_id", "member_id", "member_name"], str(rows[:1]))
check("one data row", len(rows) == 2, str(rows))
check("formula injection neutralised", rows[1][2] == f"'=cmd{tag}", str(rows[1]))
check("filename header set", f"session-{sid}-attendance.csv" in r.headers["content-disposition"])
check("own instructor can export", asha.get(f"/sessions/{sid}/attendance.csv").status_code == 200)
check("other instructor blocked (403)", dev.get(f"/sessions/{sid}/attendance.csv").status_code == 403)
check("no login blocked (401)", httpx.get(f"{BASE}/sessions/{sid}/attendance.csv").status_code == 401)

print()
print("ALL PASSED" if not failures else f"{len(failures)} FAILED: {failures}")
sys.exit(1 if failures else 0)
