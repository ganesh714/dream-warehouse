"""Planner that generates candidate paths, asks imagine(), and picks the safest fast move."""
from collections import Counter

from sim.warehouse import distances, is_free, move
from world_model.world_model import imagine

MAX_PLAN_STEPS = 8
RISK_WEIGHT = 10.0


def build_candidate_plans(state):
    """Build up to 5 candidate plans (up, down, left, right, wait), each <= 8 steps.

    Returns a list of (actions, steps_to_goal) tuples.
    Ties follow action order 0, 1, 2, 3, 4 for first move and 0..3 when extending.
    """
    shelves = {tuple(s) for s in state["shelves"]}
    robot = tuple(state["robot"])
    goal = tuple(state["goal"])
    dist = distances(shelves, goal)

    candidates = []
    for first_action in range(5):
        next_pos = move(robot, first_action)
        if not is_free(shelves, next_pos):
            continue
        if next_pos not in dist:
            continue

        steps_to_goal = 1 + dist[next_pos]
        plan = [first_action]
        pos = next_pos

        while len(plan) < MAX_PLAN_STEPS and pos != goal:
            cur_d = dist[pos]
            for action in range(4):
                nxt = move(pos, action)
                if nxt in dist and dist[nxt] == cur_d - 1:
                    plan.append(action)
                    pos = nxt
                    break
            else:
                break

        candidates.append((plan, steps_to_goal))

    return candidates


def most_common_next(futures):
    """Compute the most common first position across imagined futures."""
    if not futures:
        return {"robot": None, "forklifts": {}}

    robot_counts = Counter(tuple(f["robot"][0]) for f in futures)
    robot_next = list(robot_counts.most_common(1)[0][0])

    forklift_ids = list(futures[0]["forklifts"].keys())
    forklifts_next = {}
    for fid in forklift_ids:
        counts = Counter(tuple(f["forklifts"][fid][0]) for f in futures)
        forklifts_next[fid] = list(counts.most_common(1)[0][0])

    return {"robot": robot_next, "forklifts": forklifts_next}


def plan_next_move(state, n_futures=20):
    """Evaluate all legal first moves via imagine() and pick the lowest-scoring plan."""
    raw_candidates = build_candidate_plans(state)
    if not raw_candidates:
        raise ValueError("No legal moves or goal is unreachable from current robot position")

    plans = [plan for plan, _ in raw_candidates]
    prediction = imagine(state, plans, n_futures=n_futures)
    imagined_plans = prediction["plans"]

    scored = []
    for (actions, steps_to_goal), imagined in zip(raw_candidates, imagined_plans):
        risk = float(imagined["collision_risk"])
        score = round(steps_to_goal + RISK_WEIGHT * risk, 6)
        scored.append({
            "actions": actions,
            "steps_to_goal": steps_to_goal,
            "collision_risk": risk,
            "score": score,
        })

    chosen = min(range(len(scored)), key=lambda idx: scored[idx]["score"])
    winning_imagined = imagined_plans[chosen]
    predicted_next = most_common_next(winning_imagined["futures"])

    return {
        "candidates": scored,
        "chosen": chosen,
        "imagined": winning_imagined,
        "predicted_next": predicted_next,
        "model_version": prediction["model_version"],
    }
