"""Checks that world_model.py follows the agreed format, fake or real.

Run from the project folder: python -m tests.test_contract
"""
import copy
import json

from sim.warehouse import SIZE, make_noise, random_state, run, step
from world_model.world_model import imagine, surprise


def on_grid(pos):
    return len(pos) == 2 and all(type(v) is int and 0 <= v < SIZE for v in pos)


def check_future(future, state, n_steps):
    assert set(future) == {"robot", "forklifts", "collision_step", "goal_step"}
    assert set(future["forklifts"]) == {str(f["id"]) for f in state["forklifts"]}
    for path in [future["robot"], *future["forklifts"].values()]:
        assert len(path) == n_steps and all(on_grid(p) for p in path)
    for key in ("collision_step", "goal_step"):
        assert future[key] is None or 0 <= future[key] < n_steps


for n_forklifts in range(5):
    state = random_state(9000 + n_forklifts, 1, n_forklifts)
    before = copy.deepcopy(state)
    plans = [[0, 0, 3], [4, 3, 0, 1, 2, 3, 3, 0], [2]]     # lengths may differ
    out = imagine(state, plans, n_futures=20, seed=42)
    assert state == before, "imagine() must not change the state"
    json.dumps(out)                                        # plain Python types only
    assert out == imagine(state, plans, n_futures=20, seed=42), "same seed, same answer"
    assert isinstance(out["model_version"], str) and len(out["plans"]) == len(plans)
    for plan, res in zip(plans, out["plans"]):
        assert res["actions"] == plan and len(res["futures"]) == 20
        assert len(res["uncertainty"]) == len(plan)
        assert all(0 <= u <= 1 for u in res["uncertainty"])
        hits = sum(f["collision_step"] is not None for f in res["futures"])
        assert abs(res["collision_risk"] - hits / 20) < 1e-6
        for future in res["futures"]:
            check_future(future, state, len(plan))
        check_future(run(state, plan, seed=5), state, len(plan))   # reality matches too
    nxt, _ = step(state, 0, make_noise(1, 1)[0])
    value = surprise(state, 0, nxt)
    assert isinstance(value, float) and value >= 0

print("contract ok, model_version =", out["model_version"])
