"""The trained world model. export_onnx.py copies this into world_model/.

It never uses the simulator's step() or run(). is_collision() only compares
positions.
"""
import glob
import os

import numpy as np
import onnxruntime as ort

from sim.warehouse import is_collision
from world_model.encoding import N_LIFTS, SIZE, encode, pack, walls_from

HERE = os.path.dirname(os.path.abspath(__file__))
_OPTIONS = ort.SessionOptions()
_OPTIONS.intra_op_num_threads = min(2, os.cpu_count() or 1)      # small models, small servers
_OPTIONS.add_session_config_entry("session.intra_op.allow_spinning", "0")
MODELS = [ort.InferenceSession(p, _OPTIONS, providers=["CPUExecutionProvider"])
          for p in sorted(glob.glob(os.path.join(HERE, "model_*.onnx")))]
if not MODELS:
    raise FileNotFoundError("no model_*.onnx files next to world_model.py")
MODEL_VERSION = "onnx-v1" if len(MODELS) >= 5 else "onnx-v0"
PROBES = 4        # sampled futures on which all models are compared


def _softmax(z):
    z = np.exp(z - z.max(-1, keepdims=True))
    return z / z.sum(-1, keepdims=True)


def _predict(model, x):
    robot, lifts = model.run(None, {"x": x.astype(np.float32)})
    return _softmax(robot), _softmax(lifts)


def _pick(probs, u):
    """Sample one option per row. u holds random numbers from 0 to 1."""
    total = probs.cumsum(-1)
    return np.minimum((total < u[..., None] * total[..., -1:]).sum(-1), probs.shape[-1] - 1)


def _entropy(p):
    return -(p * np.log(np.maximum(p, 1e-12))).sum(-1)


def _pos(cell):
    return [int(cell) // SIZE, int(cell) % SIZE]


def imagine(state, plans, n_futures=20, seed=42):
    n_plans, longest = len(plans), max(len(p) for p in plans)
    acts = np.array([list(p) + [4] * (longest - len(p)) for p in plans])
    lengths = np.array([len(p) for p in plans])      # finished plans need no more work
    batch = n_plans * n_futures
    plan_of, future_of = np.divmod(np.arange(batch), n_futures)

    r0, c0, h0 = pack(state)
    present = c0 >= 0
    walls = np.repeat(walls_from(state["shelves"])[None], batch, 0)
    robot, cells, heads = np.full(batch, r0), np.tile(c0, (batch, 1)), np.tile(h0, (batch, 1))
    # Future number k gets the same luck in every plan, so plans compare fairly.
    luck = np.random.default_rng(seed).random((longest, n_futures, 1 + N_LIFTS))
    robots, lifts = np.zeros((longest, batch), int), np.zeros((longest, batch, N_LIFTS), int)
    uncertainty = np.zeros((longest, n_plans))

    for t in range(longest):
        # Many futures are still in the same situation, so predict each one only once.
        action = acts[plan_of, t]
        live = t < lengths[plan_of]
        key = np.column_stack([robot, cells, heads, action])
        _, first, same = np.unique(key, axis=0, return_index=True, return_inverse=True)
        same = same.reshape(-1)
        x = encode(walls[first], robot[first], cells[first], heads[first], action[first])
        probe = (future_of < PROBES) & live & (len(MODELS) > 1)
        new_robot, new_cells, new_heads = robot.copy(), cells.copy(), heads.copy()
        answers = []
        for m, model in enumerate(MODELS):
            mine = (future_of % len(MODELS) == m) & live
            need = np.unique(same[mine | probe])
            if not len(need):
                continue
            row = np.zeros(len(first), int)
            row[need] = np.arange(len(need))
            p_robot, p_lifts = _predict(model, x[need])
            if probe.any():
                answers.append((p_robot[row[same[probe]]], p_lifts[row[same[probe]]]))
            if mine.any():
                at, u = row[same[mine]], luck[t, future_of[mine]]
                new_robot[mine] = _pick(p_robot[at], u[:, 0])
                pick = _pick(p_lifts[at], u[:, 1:])
                new_cells[mine] = np.where(present, pick % 144, -1)
                new_heads[mine] = np.where(present, pick // 144, 0)

        if answers:
            gaps = []
            for part in (0, 1):
                p = np.stack([a[part] for a in answers])
                gap = _entropy(p.mean(0)) - _entropy(p).mean(0)
                gaps.append(gap[:, None] if part == 0 else gap[:, present])
            gap = np.concatenate(gaps, 1).mean(1) / np.log(len(MODELS))
            count = np.bincount(plan_of[probe], minlength=n_plans)
            uncertainty[t] = np.bincount(plan_of[probe], gap, n_plans) / np.maximum(count, 1)
        robot, cells, heads = new_robot, new_cells, new_heads
        robots[t], lifts[t] = robot, cells

    ids = [i for i in range(N_LIFTS) if present[i]]
    goal, results = list(state["goal"]), []
    for p, plan in enumerate(plans):
        futures = []
        for k in range(n_futures):
            b, steps = p * n_futures + k, range(len(plan))
            path = [_pos(robots[t, b]) for t in steps]
            moves = {i: [_pos(lifts[t, b, i]) for t in steps] for i in ids}
            hit, before, lift_before = None, state["robot"], {i: _pos(c0[i]) for i in ids}
            for t in steps:
                if any(is_collision(before, path[t], lift_before[i], moves[i][t]) for i in ids):
                    hit = t
                    break
                before, lift_before = path[t], {i: moves[i][t] for i in ids}
            futures.append({"robot": path, "forklifts": {str(i): moves[i] for i in ids},
                            "collision_step": hit,
                            "goal_step": path.index(goal) if goal in path else None})
        results.append({
            "actions": [int(a) for a in plan],
            "collision_risk": sum(f["collision_step"] is not None for f in futures) / n_futures,
            "uncertainty": [round(float(min(max(v, 0), 1)), 4) for v in uncertainty[:len(plan), p]],
            "futures": futures,
        })
    return {"model_version": MODEL_VERSION, "plans": results}


def surprise(state, action, next_state):
    robot, cells, heads = pack(state)
    _, cells_next, heads_next = pack(next_state)
    present = cells >= 0
    if not present.any():
        return 0.0
    x = encode(walls_from(state["shelves"])[None], np.array([robot]), cells[None], heads[None],
               np.array([action]))
    p = np.mean([_predict(m, x)[1][0] for m in MODELS], 0)
    seen = p[np.arange(N_LIFTS), heads_next * 144 + cells_next][present]
    return float(-np.log(np.clip(seen, 1e-4, 1)).mean())
