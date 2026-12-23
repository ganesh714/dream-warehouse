"""API integration tests for PS9.

Run from the project folder:
    python -m tests.test_api
    python -m tests.test_api https://your-app-url
"""
import copy
import sys
import time

import requests

from sim.warehouse import random_state, run

BASE_URL = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8000"
SESSION = requests.Session()
if "127.0.0.1" in BASE_URL or "localhost" in BASE_URL:
    SESSION.trust_env = False


def post(path, payload):
    return SESSION.post(f"{BASE_URL}{path}", json=payload, timeout=30)


def get(path):
    return SESSION.get(f"{BASE_URL}{path}", timeout=30)


def wait_for_server(timeout=15):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            r = get("/health")
            if r.status_code == 200:
                return r.json()
        except requests.RequestException:
            pass
        time.sleep(0.3)
    raise RuntimeError(f"Server at {BASE_URL} did not respond within {timeout}s")


def test_health_and_metrics():
    r = get("/health")
    assert r.status_code == 200, r.text
    health = r.json()
    assert isinstance(health.get("model_version"), str)

    r = get("/metrics")
    assert r.status_code == 200, r.text
    metrics = r.json()
    for key in (
        "model_version",
        "training",
        "test",
        "horizon",
        "forklift_accuracy",
        "forklift_error_cells",
        "robot_accuracy",
        "surprise_threshold",
        "failure_cases",
        "limitations",
    ):
        assert key in metrics, f"Missing key in /metrics: {key}"
    return health["model_version"]


def test_reset_and_conflicts():
    # Custom state reset
    custom = random_state(9010, 2, 2)
    r = post("/reset", {"state": custom, "seed": 7})
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["t"] == 0
    assert data["state"] == custom
    assert isinstance(data["session_id"], str)
    sid = data["session_id"]

    # Refused: block robot cell
    r = post("/conflict", {"session_id": sid, "type": "block", "pos": custom["robot"]})
    assert r.status_code == 400

    # Refused: block goal cell
    r = post("/conflict", {"session_id": sid, "type": "block", "pos": custom["goal"]})
    assert r.status_code == 400

    # Refused: block forklift cell
    r = post("/conflict", {"session_id": sid, "type": "block", "pos": custom["forklifts"][0]["pos"]})
    assert r.status_code == 400

    # Find a free cell that doesn't disconnect the goal, block and unblock it
    shelves = {tuple(s) for s in custom["shelves"]}
    occupied = shelves | {tuple(custom["robot"]), tuple(custom["goal"])} | {
        tuple(f["pos"]) for f in custom["forklifts"]
    }
    free_cells = [[row, col] for row in range(12) for col in range(12) if (row, col) not in occupied]
    blocked_cell = None
    for cell in free_cells:
        res = post("/conflict", {"session_id": sid, "type": "block", "pos": cell})
        if res.status_code == 200:
            blocked_cell = cell
            assert cell in res.json()["state"]["shelves"]
            break
    assert blocked_cell is not None, "Expected at least one valid blockable cell"

    # Blocking an already blocked cell fails
    r = post("/conflict", {"session_id": sid, "type": "block", "pos": blocked_cell})
    assert r.status_code == 400

    # Unblocking succeeds
    r = post("/conflict", {"session_id": sid, "type": "unblock", "pos": blocked_cell})
    assert r.status_code == 200
    assert blocked_cell not in r.json()["state"]["shelves"]

    # Add forklifts up to 4 and check 5th fails
    r = post("/conflict", {"session_id": sid, "type": "add_forklift", "pos": blocked_cell, "heading": "left"})
    assert r.status_code == 200
    assert len(r.json()["state"]["forklifts"]) == 3

    # Pick another free cell for 4th forklift
    occupied = {tuple(s) for s in r.json()["state"]["shelves"]} | {
        tuple(r.json()["state"]["robot"]),
        tuple(r.json()["state"]["goal"]),
    } | {tuple(f["pos"]) for f in r.json()["state"]["forklifts"]}
    extra = next([row, col] for row in range(12) for col in range(12) if (row, col) not in occupied)
    r = post("/conflict", {"session_id": sid, "type": "add_forklift", "pos": extra, "heading": "up"})
    assert r.status_code == 200
    assert len(r.json()["state"]["forklifts"]) == 4

    # Turn forklift
    r = post("/conflict", {"session_id": sid, "type": "turn_forklift", "id": 0, "heading": "down"})
    assert r.status_code == 200
    f0 = next(f for f in r.json()["state"]["forklifts"] if f["id"] == 0)
    assert f0["heading"] == "down"

    # 5th forklift must be refused
    occupied = {tuple(s) for s in r.json()["state"]["shelves"]} | {
        tuple(r.json()["state"]["robot"]),
        tuple(r.json()["state"]["goal"]),
    } | {tuple(f["pos"]) for f in r.json()["state"]["forklifts"]}
    extra2 = next([row, col] for row in range(12) for col in range(12) if (row, col) not in occupied)
    r = post("/conflict", {"session_id": sid, "type": "add_forklift", "pos": extra2, "heading": "right"})
    assert r.status_code == 400

    # Refused: blocking a corridor so goal becomes unreachable
    corridor_state = {
        "shelves": [[1, 0], [0, 2], [2, 0], [2, 1], [2, 2]],
        "robot": [0, 0],
        "goal": [5, 5],
        "forklifts": [],
    }
    r = post("/reset", {"state": corridor_state})
    assert r.status_code == 200
    csid = r.json()["session_id"]
    r = post("/conflict", {"session_id": csid, "type": "block", "pos": [0, 1]})
    assert r.status_code == 400


def run_scenario(name):
    r = post("/reset", {"scenario": name})
    assert r.status_code == 200, r.text
    sid = r.json()["session_id"]
    last = None
    for _ in range(60):
        step_res = post("/step", {"session_id": sid})
        assert step_res.status_code == 200, step_res.text
        last = step_res.json()
        for key in ("t", "candidates", "chosen", "imagined", "predicted_next", "actual", "surprise", "status"):
            assert key in last
        assert 0 <= last["chosen"] < len(last["candidates"])
        if last["status"] != "running":
            break
    assert last is not None and last["status"] in ("goal", "collision", "timeout")

    # Stepping a finished session must return 400
    r_after = post("/step", {"session_id": sid})
    assert r_after.status_code == 400
    return last["status"], last["t"]


def test_scenarios(model_version):
    expected = {
        "clear_path": ("goal", 10),
        "busy_crossing": ("collision", 9),
        "erratic": ("goal", 16),
    }
    for name, (exp_status, exp_moves) in expected.items():
        status, moves = run_scenario(name)
        if model_version == "fake":
            assert (status, moves) == (exp_status, exp_moves), (
                f"{name}: expected {(exp_status, exp_moves)}, got {(status, moves)}"
            )


def test_counterfactual():
    r1 = post("/reset", {"scenario": "busy_crossing", "seed": 1})
    r2 = post("/reset", {"scenario": "busy_crossing", "seed": 1})
    assert r1.status_code == 200 and r2.status_code == 200
    s1 = r1.json()
    s2 = r2.json()
    sid1, sid2 = s1["session_id"], s2["session_id"]

    # Advance both by 2 steps
    for _ in range(2):
        step1 = post("/step", {"session_id": sid1}).json()
        step2 = post("/step", {"session_id": sid2}).json()
        assert step1["actual"]["state"] == step2["actual"]["state"]
    mid_state = copy.deepcopy(step1["actual"]["state"])

    plans = [[0, 0, 3, 3], [4, 4, 1, 2, 2]]
    cf_res = post("/counterfactual", {"session_id": sid1, "plans": plans})
    assert cf_res.status_code == 200, cf_res.text
    cf = cf_res.json()
    assert len(cf["predicted"]["plans"]) == 2
    assert len(cf["actual"]) == 2

    # Actual must match sim.warehouse.run(mid_state, plan, seed=1, t=2, turn_rate=0.10)
    for plan, actual_run in zip(plans, cf["actual"]):
        expected_run = run(mid_state, plan, seed=1, t=2, turn_rate=0.10)
        assert actual_run == expected_run

    # Session must be unchanged after counterfactual: next step on sid1 matches sid2
    next1 = post("/step", {"session_id": sid1}).json()
    next2 = post("/step", {"session_id": sid2}).json()
    assert next1["t"] == 3 and next1["actual"] == next2["actual"]


def play_steps(payload, n=5):
    """Start a run and return its first answer and the real states of the first moves."""
    start = post("/reset", payload)
    assert start.status_code == 200, start.text
    start, states = start.json(), []
    for _ in range(n):
        res = post("/step", {"session_id": start["session_id"]}).json()
        states.append(res["actual"]["state"])
        if res["status"] != "running":
            break
    return start, states


def test_random_and_repeat():
    # A new warehouse keeps the forklifts and turn rate of its scenario.
    for name, forklifts, rate in (("clear_path", 1, 0.10), ("busy_crossing", 4, 0.10), ("erratic", 4, 0.60)):
        request = {"scenario": name, "seed": 11, "new_layout": True}
        first, states = play_steps(request)
        other = post("/reset", request).json()
        assert first["state"] != other["state"], "two new warehouses are identical"
        assert len(first["state"]["forklifts"]) == forklifts
        assert first["seed"] == 11 and first["turn_rate"] == rate

    # The same start, seed and turn rate must give the same run.
    _, again = play_steps({k: first[k] for k in ("state", "seed", "turn_rate")})
    assert again == states


def main():
    health = wait_for_server()
    model_version = test_health_and_metrics()
    test_reset_and_conflicts()
    test_scenarios(model_version)
    test_counterfactual()
    test_random_and_repeat()
    print(f"all API tests passed against {BASE_URL} (model_version={health['model_version']})")


if __name__ == "__main__":
    main()
