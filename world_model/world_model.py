"""STAND-IN world model. Same functions and output as the real one, but no AI.

Forklifts just drive straight. Replace this file with the trained version
before judging. MODEL_VERSION is "fake" so the app can show a warning.
"""
from sim.warehouse import HEADINGS, is_collision, is_free, move

MODEL_VERSION = "fake"


def imagine(state, plans, n_futures=20, seed=42):
    shelves = {tuple(s) for s in state["shelves"]}
    results = []
    for actions in plans:
        robot = tuple(state["robot"])
        lifts = {str(f["id"]): tuple(f["pos"]) for f in state["forklifts"]}
        heading = {str(f["id"]): HEADINGS.index(f["heading"]) for f in state["forklifts"]}
        future = {"robot": [], "forklifts": {k: [] for k in lifts},
                  "collision_step": None, "goal_step": None}
        for i, action in enumerate(actions):
            old_robot, target = robot, move(robot, action)
            robot = target if is_free(shelves, target) else robot
            future["robot"].append(list(robot))
            for k, old in lifts.items():
                ahead = move(old, heading[k])
                lifts[k] = ahead if is_free(shelves, ahead) else old
                future["forklifts"][k].append(list(lifts[k]))
                if (future["collision_step"] is None
                        and is_collision(old_robot, robot, old, lifts[k])):
                    future["collision_step"] = i
            if future["goal_step"] is None and list(robot) == list(state["goal"]):
                future["goal_step"] = i
        results.append({
            "actions": list(actions),
            "collision_risk": float(future["collision_step"] is not None),
            "uncertainty": [0.0] * len(actions),
            "futures": [future] * n_futures,
        })
    return {"model_version": MODEL_VERSION, "plans": results}


def surprise(state, action, next_state):
    return 0.0
