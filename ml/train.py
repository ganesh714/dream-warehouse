"""Trains the world models.

python -m ml.train --seeds 0 --epochs 10     one quick model
python -m ml.train                           all five models
"""
import argparse
import json
import os
import time

import numpy as np
import torch

from ml.encoding import encode
from ml.model import WorldModel, loss_fn


def load(path, device):
    d = np.load(path)
    rows, layout = d["rows"].astype(np.int64), d["layout"]
    robot, cells, heads, action = rows[:, 0], rows[:, 1:5], rows[:, 5:9], rows[:, 9]
    robot_next, cells_next, heads_next = rows[:, 10], rows[:, 11:15], rows[:, 15:19]
    x = encode(d["walls"][layout], robot, cells, heads, action)
    lift_next = np.where(cells_next >= 0, heads_next * 144 + cells_next, -1)
    # Baseline: drive one cell ahead, or stay if a wall is there.
    dr, dc = np.array([-1, 1, 0, 0])[heads], np.array([0, 0, -1, 1])[heads]
    r, c = cells // 12, cells % 12
    blocked = d["walls"][layout][np.arange(len(r))[:, None], r + dr + 1, c + dc + 1] == 1
    straight = np.where(blocked, cells, (r + dr) * 12 + c + dc)
    there = cells >= 0
    base = {"straight_line": float((straight == cells_next)[there].mean()),
            "no_change": float((cells == cells_next)[there].mean())}
    to = lambda a: torch.from_numpy(a).to(device)
    return to(x), to(robot_next), to(lift_next), base


@torch.no_grad()
def evaluate(model, x, robot_next, lift_next, batch=8192):
    model.eval()
    loss = robot_ok = lift_ok = lifts = 0
    for i in range(0, len(x), batch):
        rl, ll = model(x[i:i + batch].float())
        rn, ln = robot_next[i:i + batch], lift_next[i:i + batch]
        loss += loss_fn(rl, ll, rn, ln)[0].item() * len(rn)
        robot_ok += (rl.argmax(1) == rn).sum().item()
        there = ln >= 0
        # Most likely cell, adding up the four headings.
        cell = ll.softmax(-1).reshape(-1, 4, 4, 144).sum(2).argmax(-1)
        lift_ok += (cell == ln % 144)[there].sum().item()
        lifts += there.sum().item()
    return loss / len(x), robot_ok / len(x), lift_ok / max(lifts, 1)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--data", default="data")
    p.add_argument("--out", default="checkpoints")
    p.add_argument("--seeds", type=int, nargs="+", default=[0, 1, 2, 3, 4])
    p.add_argument("--epochs", type=int, default=30)
    p.add_argument("--batch", type=int, default=1024)
    p.add_argument("--lr", type=float, default=1e-3)
    a = p.parse_args()
    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cuda":                       # shared GPU: never take more than 10%
        torch.cuda.set_per_process_memory_fraction(0.10)
    os.makedirs(a.out, exist_ok=True)
    x, rn, ln, _ = load(f"{a.data}/train.npz", device)
    vx, vrn, vln, base = load(f"{a.data}/val.npz", device)
    print(f"{device}: {len(x)} training examples, {len(vx)} validation examples")
    print(f"baselines at step 1: straight_line {base['straight_line']:.3f}, "
          f"no_change {base['no_change']:.3f}")

    for seed in a.seeds:
        torch.manual_seed(seed)
        model = WorldModel().to(device)
        opt = torch.optim.AdamW(model.parameters(), lr=a.lr)
        steps = a.epochs * -(-len(x) // a.batch)
        sched = torch.optim.lr_scheduler.OneCycleLR(opt, a.lr * 3, total_steps=steps)
        best, start = None, time.time()
        for epoch in range(1, a.epochs + 1):
            model.train()
            order, total = torch.randperm(len(x), device=device), 0.0
            for i in range(0, len(x), a.batch):
                j = order[i:i + a.batch]
                loss, _, _ = loss_fn(*model(x[j].float()), rn[j], ln[j])
                opt.zero_grad(set_to_none=True)
                loss.backward()
                torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
                opt.step()
                sched.step()
                total += loss.detach() * len(j)
            val, robot_acc, lift_acc = evaluate(model, vx, vrn, vln)
            mark = ""
            if best is None or val < best["val_loss"]:
                best = {"val_loss": val, "robot_acc": robot_acc, "lift_acc": lift_acc, "epoch": epoch}
                torch.save(model.state_dict(), f"{a.out}/model_{seed}.pt")
                mark = "  saved"
            print(f"seed {seed} epoch {epoch:2d}: train {float(total) / len(x):.4f}  val {val:.4f}  "
                  f"robot {robot_acc:.3f}  forklifts {lift_acc:.3f}{mark}", flush=True)
        info = {**best, "seed": seed, "epochs": a.epochs, "batch": a.batch, "lr": a.lr,
                "train_examples": len(x), "seconds": round(time.time() - start),
                "parameters": sum(q.numel() for q in model.parameters())}
        json.dump(info, open(f"{a.out}/model_{seed}.json", "w"), indent=2)
        verdict = "beats" if best["lift_acc"] > base["straight_line"] else "DOES NOT BEAT"
        print(f"seed {seed}: best forklift accuracy {best['lift_acc']:.3f} {verdict} straight_line, "
              f"{info['seconds']}s\n", flush=True)
    if device == "cuda":
        print(f"peak GPU memory: {torch.cuda.max_memory_reserved() / 2**30:.1f} GB")


if __name__ == "__main__":
    main()
