"""Counts crashes on 200 random warehouses that were not used in training.

python -m ml.compare_planners

Every planner faces the same warehouses and the same luck.
"""
from multiprocessing import Pool

from backend.planner import build_candidate_plans, plan_next_move
from ml.evaluate import straight_line
from sim.warehouse import is_collision, make_noise, random_state, step

RUNS, FORKLIFTS, MAX_MOVES = 200, 4, 60
PLANNERS = ["Shortest path, no prediction", "Assume forklifts drive straight", "Trained world model"]


def choose(planner, state):
    if planner == 2:
        answer = plan_next_move(state)
        return answer["candidates"][answer["chosen"]]["actions"][0]
    best = None
    for actions, steps_to_goal in build_candidate_plans(state):
        risk = 0
        if planner == 1:
            robot = simulate_robot(state, actions)
            lifts = straight_line(state, len(actions))
            for f in state["forklifts"]:
                path = [f["pos"]] + lifts[str(f["id"])]
                if any(is_collision(robot[t], robot[t + 1], path[t], path[t + 1])
                       for t in range(len(actions))):
                    risk = 1
        score = steps_to_goal + 10 * risk
        if best is None or score < best[0]:
            best = (score, actions[0])
    return best[1]


def simulate_robot(state, actions):
    """Planned robot cells. The plans never drive into a shelf."""
    moves = [(-1, 0), (1, 0), (0, -1), (0, 1), (0, 0)]
    path = [tuple(state["robot"])]
    for a in actions:
        path.append((path[-1][0] + moves[a][0], path[-1][1] + moves[a][1]))
    return path


def play(job):
    planner, k = job
    state, noise = random_state(9200 + k, k, FORKLIFTS), make_noise(70000 + k, MAX_MOVES)
    for t in range(MAX_MOVES):
        state, info = step(state, choose(planner, state), noise[t])
        if info["collision"]:
            return "collision", t + 1
        if info["reached_goal"]:
            return "goal", t + 1
    return "timeout", MAX_MOVES


def main():
    with Pool() as pool:
        for planner, name in enumerate(PLANNERS):
            results = pool.map(play, [(planner, k) for k in range(RUNS)])
            crashes = sum(r == "collision" for r, _ in results)
            moves = [m for r, m in results if r == "goal"]
            print(f"{name:<34} {crashes:3d} of {RUNS} crashed ({crashes / RUNS:.1%}), "
                  f"{sum(moves) / len(moves):.1f} moves to the goal on average", flush=True)


if __name__ == "__main__":
    main()
