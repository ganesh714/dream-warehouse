"""Run from the project folder: python -m tests.test_warehouse"""
import copy
import time

import numpy as np

from sim import warehouse as w

# Same seed gives the same run, and the input state is never changed.
s = w.random_state(1, 1)
before = copy.deepcopy(s)
acts = [0, 3, 3, 4, 1, 2, 0, 0]
assert w.run(s, acts, 7) == w.run(s, acts, 7)
assert s == before

# Playing 8 steps at once equals playing 4 and then continuing with t=4.
noise, mid = w.make_noise(7, 8), s
for i in range(4):
    mid, _ = w.step(mid, acts[i], noise[i])
assert w.run(s, acts, 7)["robot"][4:] == w.run(mid, acts[4:], 7, t=4)["robot"]
assert w.run(s, acts, 7)["forklifts"]["0"][4:] == w.run(mid, acts[4:], 7, t=4)["forklifts"]["0"]

# The robot cannot leave the grid.
corner = {"shelves": [], "robot": [0, 0], "goal": [5, 5], "forklifts": []}
nxt, info = w.step(corner, 0, w.make_noise(0, 1)[0])
assert nxt["robot"] == [0, 0] and info["robot_blocked"]

# Head-on swap is a collision when the forklift does not brake.
swap = {"shelves": [], "robot": [5, 5], "goal": [0, 0],
        "forklifts": [{"id": 0, "pos": [5, 6], "heading": "left"}]}
_, info = w.step(swap, 3, np.full((4, 3), 0.99))
assert info["collision"]

# Long random play: everything stays legal.
rng = np.random.default_rng(0)
steps = turns = hits = stuck = lifts_seen = 0
start = time.time()
for k in range(1000):
    s = w.random_state(k, k, n_forklifts=k % 5)
    noise = w.make_noise(k, 40)
    walls = {tuple(x) for x in s["shelves"]}
    for t in range(40):
        n, info = w.step(s, int(rng.integers(5)), noise[t])
        cells = [tuple(f["pos"]) for f in n["forklifts"]]
        assert len(set(cells)) == len(cells)
        assert all(w.is_free(walls, c) for c in cells + [tuple(n["robot"])])
        for a, b in zip(s["forklifts"], n["forklifts"]):
            lifts_seen += 1
            turns += a["heading"] != b["heading"]
            stuck += a["pos"] == b["pos"]
        hits += info["collision"]
        steps += 1
        s = n
rate = steps / (time.time() - start)
print(f"all checks passed: {steps} steps, {rate:.0f} steps/s, "
      f"turned {turns/lifts_seen:.1%}, stood still {stuck/lifts_seen:.1%}, "
      f"collisions {hits/steps:.1%}")
