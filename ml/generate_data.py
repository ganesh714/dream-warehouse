"""Records simulator runs as training data.

python -m ml.generate_data --layouts 200     quick test
python -m ml.generate_data                   full data (4000 layouts)
"""
import argparse
import os
import time
from multiprocessing import Pool

import numpy as np

from ml.encoding import pack, walls_from
from sim.warehouse import distances, make_noise, random_state, step

RUNS, STEPS = 5, 20
SPLITS = {"train": 0, "val": 4000, "test": 5000}     # first layout seed of each split


def play_layout(layout_seed):
    rows = []
    for k in range(RUNS):
        seed = layout_seed * 10 + k
        rng = np.random.default_rng([seed, 11])
        state = random_state(layout_seed, seed, n_forklifts=int(rng.integers(0, 5)))
        if state["forklifts"] and rng.random() < 0.5:          # start near a forklift
            lifts = {tuple(f["pos"]) for f in state["forklifts"]}
            near = [c for c, d in distances(state["shelves"], state["forklifts"][0]["pos"]).items()
                    if 1 <= d <= 3 and c not in lifts]
            if near:
                state["robot"] = list(near[rng.integers(len(near))])
        noise, action = make_noise(seed, STEPS), int(rng.integers(5))
        for t in range(STEPS):
            if rng.random() >= 0.5:
                action = int(rng.integers(5))
            nxt, info = step(state, action, noise[t])
            r0, c0, h0 = pack(state)
            r1, c1, h1 = pack(nxt)
            rows.append([r0, *c0, *h0, action, r1, *c1, *h1])
            state = nxt
            if info["collision"]:
                break
    return walls_from(state["shelves"]), np.array(rows, np.int16)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--layouts", type=int, default=4000, help="number of training layouts")
    p.add_argument("--out", default="data")
    a = p.parse_args()
    os.makedirs(a.out, exist_ok=True)
    held_out = max(20, min(500, a.layouts // 8))
    used = {}
    for split, first in SPLITS.items():
        seeds = range(first, first + (a.layouts if split == "train" else held_out))
        start = time.time()
        with Pool() as pool:
            parts = pool.map(play_layout, seeds, chunksize=8)
        used[split] = {w.tobytes() for w, _ in parts}
        np.savez_compressed(
            f"{a.out}/{split}.npz",
            walls=np.stack([w for w, _ in parts]),
            layout=np.concatenate([np.full(len(r), i) for i, (_, r) in enumerate(parts)]),
            rows=np.concatenate([r for _, r in parts]))
        print(f"{split}: {len(parts)} layouts, {sum(len(r) for _, r in parts)} examples, "
              f"{time.time() - start:.0f}s")
    assert not used["train"] & (used["val"] | used["test"]), "a layout is in two splits"
    print("ok: no layout appears in two splits")


if __name__ == "__main__":
    main()
