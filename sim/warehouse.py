"""PS9 warehouse simulator: the "real world" that the AI model must learn.

Positions are [row, col] and [0, 0] is the top left.
Actions: 0 up, 1 down, 2 left, 3 right, 4 wait.
No function here changes the state you pass in.
"""
import copy
from collections import deque

import numpy as np

SIZE = 12
MAX_FORKLIFTS = 4
HEADINGS = ["up", "down", "left", "right"]
MOVES = [(-1, 0), (1, 0), (0, -1), (0, 1), (0, 0)]  # index = action
WAIT = 4
TURN_RATE = 0.10   # chance that a forklift turns on its own
BRAKE_PROB = 0.50  # chance that a forklift stops for the robot


def is_free(shelves, pos):
    """True if pos is inside the grid and not a shelf. shelves is a set of tuples."""
    return 0 <= pos[0] < SIZE and 0 <= pos[1] < SIZE and tuple(pos) not in shelves


def move(pos, action):
    return (pos[0] + MOVES[action][0], pos[1] + MOVES[action][1])


def is_collision(robot_old, robot_new, forklift_old, forklift_new):
    """Same cell after the step, or the two swapped cells."""
    same = tuple(robot_new) == tuple(forklift_new)
    swapped = (tuple(robot_new) == tuple(forklift_old)
               and tuple(forklift_new) == tuple(robot_old))
    return same or swapped


def distances(shelves, target):
    """Shortest number of moves from every reachable cell to target."""
    shelves = {tuple(s) for s in shelves}
    dist = {tuple(target): 0}
    queue = deque([tuple(target)])
    while queue:
        cell = queue.popleft()
        for action in range(4):
            nxt = move(cell, action)
            if is_free(shelves, nxt) and nxt not in dist:
                dist[nxt] = dist[cell] + 1
                queue.append(nxt)
    return dist


def make_layout(layout_seed):
    """Random shelves. Every free cell can be reached from every other one."""
    rng = np.random.default_rng([layout_seed, 1])
    while True:
        shelves = set()
        for _ in range(rng.integers(6, 11)):            # shelf blocks
            length, vertical = rng.integers(2, 5), rng.integers(2)
            row, col = rng.integers(0, SIZE, 2)
            for i in range(length):
                cell = (int(row + i * vertical), int(col + i * (1 - vertical)))
                if max(cell) < SIZE:
                    shelves.add(cell)
        for _ in range(rng.integers(0, 4)):             # single blocked cells
            shelves.add(tuple(int(v) for v in rng.integers(0, SIZE, 2)))
        free = [(r, c) for r in range(SIZE) for c in range(SIZE)
                if (r, c) not in shelves]
        if len(distances(shelves, free[0])) == len(free):
            return sorted(list(s) for s in shelves)


def random_state(layout_seed, seed, n_forklifts=3):
    """A full starting state. The goal is at least 8 moves from the robot."""
    shelves = make_layout(layout_seed)
    blocked = {tuple(s) for s in shelves}
    free = [[r, c] for r in range(SIZE) for c in range(SIZE) if (r, c) not in blocked]
    rng = np.random.default_rng([seed, 2])
    while True:
        picks = rng.choice(len(free), 2 + n_forklifts, replace=False)
        robot, goal, *lifts = [list(free[i]) for i in picks]
        if distances(shelves, goal)[tuple(robot)] >= 8:
            break
    return {
        "shelves": shelves, "robot": robot, "goal": goal,
        "forklifts": [{"id": i, "pos": p, "heading": HEADINGS[rng.integers(4)]}
                      for i, p in enumerate(lifts)],
    }


def make_noise(seed, n_steps):
    """All the luck of one run. Reuse it to compare two plans fairly."""
    return np.random.default_rng([seed, 3]).random((n_steps, MAX_FORKLIFTS, 3))


def step(state, action, noise_row, turn_rate=TURN_RATE, brake_prob=BRAKE_PROB):
    """Advance the world by one step. Returns (next_state, info)."""
    new = copy.deepcopy(state)
    shelves = {tuple(s) for s in state["shelves"]}
    robot_old = tuple(state["robot"])

    # 1. The robot moves first. Shelves and the grid edge block it.
    target = move(robot_old, action)
    blocked = not is_free(shelves, target)
    robot_new = robot_old if blocked else target
    new["robot"] = list(robot_new)

    # 2. Forklifts move one at a time, lowest id first.
    lifts = sorted(new["forklifts"], key=lambda f: f["id"])
    collision = False
    for lift in lifts:
        r_turn, r_pick, r_brake = noise_row[lift["id"]]
        old = tuple(lift["pos"])
        free = [h for h in range(4) if is_free(shelves, move(old, h))]
        heading = HEADINGS.index(lift["heading"])
        if free and (heading not in free or r_turn < turn_rate):
            options = [h for h in free if h != heading] or free
            heading = options[int(r_pick * len(options))]
        lift["heading"] = HEADINGS[heading]

        ahead = move(old, heading)
        others = {tuple(o["pos"]) for o in lifts if o is not lift}
        stops = (not is_free(shelves, ahead) or ahead in others
                 or (ahead == robot_new and r_brake < brake_prob))
        now = old if stops else ahead
        lift["pos"] = list(now)
        collision = collision or is_collision(robot_old, robot_new, old, now)

    return new, {"collision": collision, "robot_blocked": blocked,
                 "reached_goal": list(robot_new) == list(state["goal"])}


def run(state, actions, seed, t=0, turn_rate=TURN_RATE, brake_prob=BRAKE_PROB):
    """Play a whole plan. Output has the same shape as one imagined future.

    t is how many steps of this seed were already used.
    """
    noise = make_noise(seed, t + len(actions))
    out = {"robot": [], "forklifts": {str(f["id"]): [] for f in state["forklifts"]},
           "collision_step": None, "goal_step": None}
    for i, action in enumerate(actions):
        state, info = step(state, action, noise[t + i], turn_rate, brake_prob)
        out["robot"].append(state["robot"])
        for f in state["forklifts"]:
            out["forklifts"][str(f["id"])].append(f["pos"])
        if info["collision"] and out["collision_step"] is None:
            out["collision_step"] = i
        if info["reached_goal"] and out["goal_step"] is None:
            out["goal_step"] = i
    return out
