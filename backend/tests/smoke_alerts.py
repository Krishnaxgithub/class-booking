from tests.helpers import CLASS_ID, INSTR_A, INSTR_B, ROOM_A, ROOM_B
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
today = date.today()


def make(days):
    tag = uuid.uuid4().hex[:8]
    r = staff.post("/members", json={"name": f"Alert {tag}", "email": f"a{tag}@pulsestudio.com",
                                     "membership_expires_on": (today + timedelta(days=days)).isoformat()})
    return r.json()


def put_date(m, days):
    return staff.put(f"/members/{m['id']}", json={"name": m["name"], "email": m["email"],
                                                  "membership_expires_on": (today + timedelta(days=days)).isoformat()})


def ids():
    return {i["member_id"] for i in staff.get("/alerts/expiry").json()["items"]}


soon, expired, far = make(3), make(-5), make(60)
a = ids()
check("expiring in 3 days is alerted", soon["id"] in a)
check("already expired is alerted", expired["id"] in a)
check("expiring in 60 days is not alerted", far["id"] not in a)
edge = make(7)
check("exactly 7 days is alerted", edge["id"] in ids())
edge2 = make(8)
check("8 days is not alerted", edge2["id"] not in ids())

before = staff.get("/alerts/expiry/count").json()["count"]
check("count matches list length", before == len(staff.get("/alerts/expiry").json()["items"]), str(before))
r = staff.post(f"/alerts/expiry/{soon['id']}/dismiss")
check("staff dismisses", r.status_code == 200, r.text)
check("dismissed alert hidden", soon["id"] not in ids())
check("badge count drops by one", staff.get("/alerts/expiry/count").json()["count"] == before - 1)
check("dismiss twice is harmless", staff.post(f"/alerts/expiry/{soon['id']}/dismiss").status_code == 200)

put_date(soon, 20)
check("new date outside window: no alert", soon["id"] not in ids())
put_date(soon, 5)
check("new later date inside window: alert RETURNS", soon["id"] in ids())
staff.post(f"/alerts/expiry/{soon['id']}/dismiss")
check("dismissed again for the new date", soon["id"] not in ids())
put_date(soon, 5)
check("same date re-saved: stays dismissed", soon["id"] not in ids())

r = staff.post(f"/alerts/expiry/{far['id']}/dismiss")
check("dismissing a non-alert rejected (409)", r.status_code == 409, r.text)
check("instructor cannot see alerts (403)", asha.get("/alerts/expiry").status_code == 403)
check("instructor cannot dismiss (403)", asha.post(f"/alerts/expiry/{expired['id']}/dismiss").status_code == 403)
check("no login blocked (401)", httpx.get(f"{BASE}/alerts/expiry/count").status_code == 401)

print()
print("ALL PASSED" if not failures else f"{len(failures)} FAILED: {failures}")
sys.exit(1 if failures else 0)
