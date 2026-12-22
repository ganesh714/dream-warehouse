"""Scores the exported ONNX package on layouts it has never seen.

python -m ml.evaluate --layouts 50     quick check
python -m ml.evaluate                  full test (500 layouts)

Many futures have to become one guess before they can be scored:
  accuracy         uses the most common cell, the best guess for an exact hit
  error in cells   uses the middle position, the best guess for a small distance
world_model and best_possible are treated the same way. The two simple
baselines only ever give one guess.
"""
import argparse
import glob
import json
import time
from collections import Counter

import numpy as np

from sim.warehouse import HEADINGS, is_free, make_noise, move, random_state, run, step
from world_model.world_model import MODEL_VERSION, imagine, surprise

HORIZON, FUTURES, FIRST = 10, 50, 5000
METHODS = ["world_model", "no_change", "straight_line", "best_possible"]


def straight_line(state, n):
    shelves, out = {tuple(s) for s in state["shelves"]}, {}
    for f in state["forklifts"]:
        cell, path = tuple(f["pos"]), []
        for _ in range(n):
            ahead = move(cell, HEADINGS.index(f["heading"]))
            cell = ahead if is_free(shelves, ahead) else cell
            path.append(list(cell))
        out[str(f["id"])] = path
    return out


def common(cells):
    return list(Counter(map(tuple, cells)).most_common(1)[0][0])


def middle(cells):
    return [int(v) for v in np.percentile(np.array(cells), 50, axis=0, method="lower")]


def score_paths(cases, turn_rate, imagined=None):
    """Accuracy and error for each step, plus the raw imagined answers."""
    hit = {m: [[] for _ in range(HORIZON)] for m in METHODS}
    off = {m: [[] for _ in range(HORIZON)] for m in METHODS}
    robot = {"world_model": [[] for _ in range(HORIZON)], "no_change": [[] for _ in range(HORIZON)]}
    answers = []
    for n, (seed, state, plan) in enumerate(cases):
        truth = run(state, plan, seed, turn_rate=turn_rate)
        dream = imagined[n] if imagined else imagine(state, [plan], FUTURES, seed=1)["plans"][0]
        answers.append((truth, dream))
        best = [run(state, plan, 10**7 + seed * FUTURES + k, turn_rate=turn_rate) for k in range(FUTURES)]
        line = straight_line(state, HORIZON)
        last = HORIZON if truth["collision_step"] is None else truth["collision_step"] + 1
        for t in range(last):
            for f in state["forklifts"]:
                i = str(f["id"])
                real = truth["forklifts"][i][t]
                dreamed = [x["forklifts"][i][t] for x in dream["futures"]]
                possible = [x["forklifts"][i][t] for x in best]
                # method: (guess for accuracy, guess for distance)
                guess = {"world_model": (common(dreamed), middle(dreamed)),
                         "no_change": (f["pos"], f["pos"]),
                         "straight_line": (line[i][t], line[i][t]),
                         "best_possible": (common(possible), middle(possible))}
                for m, (exact, near) in guess.items():
                    hit[m][t].append(exact == real)
                    off[m][t].append(abs(near[0] - real[0]) + abs(near[1] - real[1]))
            real = truth["robot"][t]
            robot["world_model"][t].append(common(x["robot"][t] for x in dream["futures"]) == real)
            robot["no_change"][t].append(state["robot"] == real)
    mean = lambda table: {m: [round(float(np.mean(v)), 4) for v in s] for m, s in table.items()}
    return mean(hit), mean(off), mean(robot), answers


def surprise_level(n_layouts, turn_rate):
    """5-move averages of surprise during ordinary play."""
    rng, values = np.random.default_rng(5), []
    for k in range(n_layouts):
        state, noise, seen = random_state(FIRST + k, 77, 3), make_noise(10**6 + k, 20), []
        for t in range(20):
            action = int(rng.integers(5))
            nxt, info = step(state, action, noise[t], turn_rate)
            seen.append(surprise(state, action, nxt))
            state = nxt
            if info["collision"]:
                break
        values += [np.mean(seen[i:i + 5]) for i in range(len(seen) - 4)]
    return np.array(values)


def find_failures(cases, answers):
    """Real test runs where the model was sure and wrong, one per kind."""
    found = {}
    for (seed, state, plan), (truth, dream) in zip(cases, answers):
        last = HORIZON if truth["collision_step"] is None else truth["collision_step"] + 1
        n = len(dream["futures"])
        for f in state["forklifts"]:
            i = str(f["id"])
            for t in range(min(last, 4)):
                votes = Counter(tuple(x["forklifts"][i][t]) for x in dream["futures"])
                share = votes[tuple(truth["forklifts"][i][t])] / n
                if share <= 0.10:
                    others = [g["pos"] for g in state["forklifts"] if g is not f]
                    close = any(abs(p[0] - f["pos"][0]) + abs(p[1] - f["pos"][1]) <= 2 for p in others)
                    kind = "Two forklifts close together" if close else "Unexpected turn"
                    if kind not in found or share < found[kind][0]:
                        found[kind] = (share, t, i, seed, state, plan)
                    break
        if truth["collision_step"] is not None and dream["collision_risk"] <= 0.10:
            if "Missed collision" not in found or dream["collision_risk"] < found["Missed collision"][0]:
                found["Missed collision"] = (dream["collision_risk"], truth["collision_step"], None,
                                             seed, state, plan)
    out = []
    for title, (share, t, i, seed, state, plan) in found.items():
        note = (f"The robot was hit at step {t + 1}, but only {share:.0%} of imagined futures had a collision."
                if i is None else
                f"At step {t + 1}, only {share:.0%} of imagined futures had forklift {i} where it really went.")
        out.append({"title": title, "note": note, "state": state, "plan": plan, "seed": seed})
    return out


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--layouts", type=int, default=500)
    p.add_argument("--data", default="data")
    p.add_argument("--checkpoints", default="checkpoints")
    p.add_argument("--out", default="world_model/metrics.json")
    a = p.parse_args()
    assert MODEL_VERSION != "fake", "run ml.export_onnx first"
    start, cases = time.time(), []
    for k in range(a.layouts):
        rng = np.random.default_rng([k, 21])
        cases.append((k, random_state(FIRST + k, k, 3), [int(v) for v in rng.integers(0, 5, HORIZON)]))

    hit, off, robot, answers = score_paths(cases, 0.10)
    wild, _, _, _ = score_paths(cases, 0.60, [d for _, d in answers])
    calm, erratic = surprise_level(a.layouts, 0.10), surprise_level(a.layouts, 0.60)
    threshold = float(np.percentile(calm, 95))

    risk = np.array([d["collision_risk"] for _, d in answers])
    crash = np.array([t["collision_step"] is not None for t, _ in answers])
    walls = [{tuple(s) for s in state["shelves"]} for _, state, _ in cases]
    cells = [tuple(c) not in w for w, (_, d) in zip(walls, answers)
             for x in d["futures"] for path in x["forklifts"].values() for c in path]
    in_shelf = 1 - float(np.mean(cells))

    infos = [json.load(open(f)) for f in sorted(glob.glob(f"{a.checkpoints}/model_*.json"))]
    train = np.load(f"{a.data}/train.npz")
    metrics = {
        "model_version": MODEL_VERSION,
        "training": {"layouts": len(train["walls"]), "transitions": len(train["rows"]),
                     "models": len(infos), "parameters_per_model": infos[0]["parameters"],
                     "epochs": infos[0]["epochs"], "seeds": [i["seed"] for i in infos]},
        "test": {"layouts": a.layouts, "runs": len(cases)},
        "horizon": list(range(1, HORIZON + 1)),
        "forklift_accuracy": hit, "forklift_error_cells": off, "robot_accuracy": robot,
        "surprise_threshold": round(threshold, 3),
        "failure_cases": find_failures(cases, answers),
        "limitations": [
            "The model learned a small simulated warehouse, not a real one.",
            f"It cannot see how often forklifts turn. When the turn rate rises from 10% to 60%, step 1 "
            f"forklift accuracy falls from {hit['world_model'][0]:.0%} to {wild['world_model'][0]:.0%}.",
            f"It samples each forklift separately, so imagined forklifts can overlap. "
            f"{in_shelf:.2%} of imagined forklift positions were inside a shelf.",
        ],
    }
    json.dump(metrics, open(a.out, "w"), indent=2)

    print(f"{MODEL_VERSION}, {a.layouts} unseen layouts, {time.time() - start:.0f}s\n")
    print("forklift accuracy   " + "".join(f"{t:>7}" for t in metrics["horizon"]))
    for m in METHODS:
        print(f"{m:<20}" + "".join(f"{v:7.3f}" for v in hit[m]))
    print(f"{'robot, world_model':<20}" + "".join(f"{v:7.3f}" for v in robot["world_model"]))
    print("\nerror in cells      " + "".join(f"{t:>7}" for t in metrics["horizon"]))
    for m in METHODS:
        print(f"{m:<20}" + "".join(f"{v:7.3f}" for v in off[m]))
    print(f"\ncollisions: {crash.mean():.1%} really happened, {risk.mean():.1%} predicted on average; "
          f"average risk was {risk[crash].mean() if crash.any() else 0:.2f} when one happened "
          f"and {risk[~crash].mean():.2f} when none did")
    print(f"surprise threshold {threshold:.2f}; above it: {np.mean(calm > threshold):.0%} of normal play, "
          f"{np.mean(erratic > threshold):.0%} of erratic play")
    print(f"imagined forklifts inside a shelf: {in_shelf:.2%}")
    print(f"failure cases saved: {[f['title'] for f in metrics['failure_cases']]}")
    print("beats straight_line at step 1:", hit["world_model"][0] > hit["straight_line"][0])


if __name__ == "__main__":
    main()
