"""Live API integration check; requires running backend + PostgreSQL.
Run: docker compose exec backend python tests/smoke_test.py
Leaves a completed mission and a cancelled mission as evidence. Spends 1 energy
and adds 5 credits; adds 1 energy first only if storage was empty.
Do not use the UI or Postman during this test (balance assertions need isolation).
"""
import json
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen
from urllib.error import HTTPError

BASE = os.getenv("API_BASE_URL", "http://localhost:8000").rstrip("/")

def request(method, path, body=None, expected=200):
    raw = None if body is None else json.dumps(body).encode()
    req = Request(BASE + path, data=raw, method=method, headers={"Content-Type": "application/json"})
    try:
        with urlopen(req, timeout=15) as response: status, data = response.status, response.read()
    except HTTPError as error:
        status, data = error.code, error.read()
    result = json.loads(data) if data else None
    if expected is not None:
        assert status == expected, f"{method} {path}: expected {expected}, got {status}: {result}"
    return status, result

def get(path): return request("GET", path)[1]
def create(title, cost=1, reward=5):
    return request("POST", "/missions", dict(title=title, description="Automated integration check", mission_type="exploration", energy_cost=cost, reward_credits=reward), 201)[1]

def main():
    tag = uuid.uuid4().hex[:8]
    assert get("/health")["database"] == "connected"
    before = get("/colony")
    if before["energy"] == 0:
        request("POST", "/colony/recharge", {"amount": 1})
        before = get("/colony")
    mission = create("Smoke expedition " + tag)
    mid = mission["id"]; path = f"/missions/{mid}"
    assert get(path)["status"] == "planned"
    assert any(m["id"] == mid for m in get("/missions?status=planned"))
    update = dict(title="Updated expedition " + tag, description="Updated through PUT", mission_type="mining", energy_cost=1, reward_credits=5)
    request("PUT", path, update)
    assert get(path)["title"] == update["title"]
    # Two simultaneous requests exercise PostgreSQL locking, not just UI logic.
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: request("POST", path + "/launch", expected=None)[0], range(2)))
    assert sorted(results) == [200, 409], results
    after_launch = get("/colony")
    assert after_launch["energy"] == before["energy"] - 1
    assert after_launch["credits"] == before["credits"]
    request("PUT", path, update, 409)
    request("DELETE", path, expected=409)
    request("POST", path + "/cancel", expected=409)
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: request("POST", path + "/complete", expected=None)[0], range(2)))
    assert sorted(results) == [200, 409], results
    after = get("/colony")
    assert after["credits"] == before["credits"] + 5
    assert after["energy"] == before["energy"] - 1
    assert get(path)["status"] == "completed"
    expensive = create("Too expensive " + tag, cost=1000)
    request("POST", f"/missions/{expensive['id']}/launch", expected=409)
    assert get(f"/missions/{expensive['id']}")["status"] == "planned"
    assert get("/colony") == after
    request("DELETE", f"/missions/{expensive['id']}", expected=204)
    request("GET", f"/missions/{expensive['id']}", expected=404)
    cancel = create("Cancelled expedition " + tag)
    request("POST", f"/missions/{cancel['id']}/cancel")
    assert get(f"/missions/{cancel['id']}")["status"] == "cancelled"
    assert get("/colony") == after
    request("POST", "/colony/recharge", {"amount": 0}, 422)
    if after["energy"] > 0: request("POST", "/colony/recharge", {"amount": 1000}, 409)
    for changes in [{"title": "   "}, {"energy_cost": -1}, {"energy_cost": True}, {"mission_type": "invalid"}, {"status": "completed"}]:
        request("POST", "/missions", {**update, **changes}, 422)
    request("GET", "/missions?status=invalid", expected=422)
    request("GET", "/missions/0", expected=422)
    print("PASS: health, CRUD, validation, insufficient energy, cancellation, transactional balances,")
    print("      concurrent launch protection, concurrent completion protection and duplicate rewards.")
    print(f"Completed mission #{mid} remains as evidence in PostgreSQL.")

if __name__ == "__main__": main()
