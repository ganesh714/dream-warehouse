"""In-memory session store and conflict / step execution for PS9."""
import copy
import uuid

from backend.planner import plan_next_move
from backend.scenarios import build_scenario
from sim.warehouse import HEADINGS, MAX_FORKLIFTS, SIZE, TURN_RATE, distances, make_noise, run, step
from world_model.world_model import MODEL_VERSION, surprise

MAX_MOVES = 60


class SessionError(Exception):
    """Raised when a session operation is invalid (maps to HTTP 400)."""


class SessionNotFoundError(Exception):
    """Raised when a session_id does not exist (maps to HTTP 404)."""


def _on_grid(pos):
    return (
        isinstance(pos, (list, tuple))
        and len(pos) == 2
        and all(isinstance(v, int) and not isinstance(v, bool) and 0 <= v < SIZE for v in pos)
    )


def _validate_state(state):
    """Validate and normalize a custom warehouse state."""
    if not isinstance(state, dict):
        raise SessionError("State must be a JSON object")
    for key in ("shelves", "robot", "goal", "forklifts"):
        if key not in state:
            raise SessionError(f"State missing required field: {key}")

    if not _on_grid(state["robot"]):
        raise SessionError("Robot position must be [row, col] within 0..11")
    if not _on_grid(state["goal"]):
        raise SessionError("Goal position must be [row, col] within 0..11")

    shelves = []
    shelf_set = set()
    for s in state["shelves"]:
        if not _on_grid(s):
            raise SessionError(f"Invalid shelf cell: {s}")
        t = tuple(s)
        if t not in shelf_set:
            shelf_set.add(t)
            shelves.append([t[0], t[1]])

    robot = list(state["robot"])
    goal = list(state["goal"])
    if tuple(robot) in shelf_set or tuple(goal) in shelf_set:
        raise SessionError("Robot and goal cannot be placed on a shelf")

    if len(state["forklifts"]) > MAX_FORKLIFTS:
        raise SessionError(f"At most {MAX_FORKLIFTS} forklifts allowed")

    forklifts = []
    seen_ids = set()
    occupied = {tuple(robot), tuple(goal)} | shelf_set
    for f in state["forklifts"]:
        if not isinstance(f, dict) or "id" not in f or "pos" not in f or "heading" not in f:
            raise SessionError("Each forklift must have id, pos, and heading")
        fid = f["id"]
        if not isinstance(fid, int) or isinstance(fid, bool) or not (0 <= fid < MAX_FORKLIFTS):
            raise SessionError(f"Invalid forklift id: {fid}")
        if fid in seen_ids:
            raise SessionError(f"Duplicate forklift id: {fid}")
        if not _on_grid(f["pos"]):
            raise SessionError(f"Forklift {fid} position out of bounds")
        if f["heading"] not in HEADINGS:
            raise SessionError(f"Forklift {fid} invalid heading: {f['heading']}")
        fpos = tuple(f["pos"])
        if fpos in shelf_set or fpos in {tuple(x["pos"]) for x in forklifts}:
            raise SessionError(f"Forklift {fid} overlaps another object")
        seen_ids.add(fid)
        forklifts.append({"id": fid, "pos": [fpos[0], fpos[1]], "heading": f["heading"]})

    dist = distances(shelf_set, goal)
    if tuple(robot) not in dist:
        raise SessionError("Goal is unreachable from robot starting position")

    return {
        "shelves": shelves,
        "robot": robot,
        "goal": goal,
        "forklifts": forklifts,
    }


class SessionStore:
    """Thread-safe-enough single-process in-memory store for active runs."""

    def __init__(self):
        self._sessions = {}

    def create(self, scenario=None, state=None, seed=1, turn_rate=None, new_layout=False):
        if seed is None:
            seed = 1
        if not isinstance(seed, int) or isinstance(seed, bool):
            raise SessionError("seed must be an integer")

        if state is not None:
            clean_state = _validate_state(state)
            tr = float(turn_rate) if turn_rate is not None else TURN_RATE
        else:
            scen_name = scenario or "clear_path"
            try:
                clean_state, default_tr = build_scenario(scen_name, new_layout)
            except KeyError as exc:
                raise SessionError(str(exc)) from exc
            tr = float(turn_rate) if turn_rate is not None else default_tr

        session_id = uuid.uuid4().hex[:12]
        self._sessions[session_id] = {
            "session_id": session_id,
            "state": copy.deepcopy(clean_state),
            "seed": seed,
            "t": 0,
            "turn_rate": tr,
            "status": "running",
            "noise": make_noise(seed, MAX_MOVES),
        }
        return {
            "session_id": session_id,
            "state": copy.deepcopy(clean_state),
            "t": 0,
            "seed": seed,
            "turn_rate": tr,
            "model_version": MODEL_VERSION,
        }

    def get(self, session_id):
        if session_id not in self._sessions:
            raise SessionNotFoundError(f"Unknown session_id: {session_id}")
        return self._sessions[session_id]

    def apply_conflict(self, session_id, conflict_type, pos=None, forklift_id=None, heading=None):
        sess = self.get(session_id)
        state = copy.deepcopy(sess["state"])
        shelves = {tuple(s) for s in state["shelves"]}
        robot = tuple(state["robot"])
        goal = tuple(state["goal"])
        forklift_cells = {tuple(f["pos"]): f for f in state["forklifts"]}

        if conflict_type == "block":
            if not _on_grid(pos):
                raise SessionError("pos must be a valid [row, col] cell on the 12x12 grid")
            cell = tuple(pos)
            if cell in shelves or cell == robot or cell == goal or cell in forklift_cells:
                raise SessionError("Cannot block cell: it is already occupied")
            new_shelves = shelves | {cell}
            dist = distances(new_shelves, goal)
            if robot not in dist:
                raise SessionError("Cannot block cell: goal can no longer be reached")
            state["shelves"] = sorted([list(s) for s in new_shelves])

        elif conflict_type == "unblock":
            if not _on_grid(pos):
                raise SessionError("pos must be a valid [row, col] cell on the 12x12 grid")
            cell = tuple(pos)
            if cell not in shelves:
                raise SessionError("Cannot unblock cell: it is not a shelf")
            new_shelves = shelves - {cell}
            state["shelves"] = sorted([list(s) for s in new_shelves])

        elif conflict_type == "add_forklift":
            if len(state["forklifts"]) >= MAX_FORKLIFTS:
                raise SessionError(f"Cannot add forklift: maximum of {MAX_FORKLIFTS} forklifts reached")
            if not _on_grid(pos):
                raise SessionError("pos must be a valid [row, col] cell on the 12x12 grid")
            cell = tuple(pos)
            if cell in shelves or cell == robot or cell == goal or cell in forklift_cells:
                raise SessionError("Cannot add forklift: cell is already occupied")
            chosen_heading = heading or "right"
            if chosen_heading not in HEADINGS:
                raise SessionError(f"Invalid heading: {chosen_heading}")
            used_ids = {f["id"] for f in state["forklifts"]}
            new_id = next(i for i in range(MAX_FORKLIFTS) if i not in used_ids)
            state["forklifts"].append({
                "id": new_id,
                "pos": [cell[0], cell[1]],
                "heading": chosen_heading,
            })
            state["forklifts"].sort(key=lambda f: f["id"])

        elif conflict_type == "turn_forklift":
            if heading not in HEADINGS:
                raise SessionError(f"Invalid heading: {heading}")
            target = None
            if forklift_id is not None:
                target = next((f for f in state["forklifts"] if f["id"] == forklift_id), None)
            elif _on_grid(pos):
                target = forklift_cells.get(tuple(pos))
            if target is None:
                raise SessionError("Forklift not found")
            target["heading"] = heading

        else:
            raise SessionError(f"Unknown conflict type: {conflict_type}")

        sess["state"] = state
        return {"state": copy.deepcopy(state)}

    def step_session(self, session_id):
        sess = self.get(session_id)
        if sess["status"] != "running":
            raise SessionError(f"Session is not running (status={sess['status']})")
        if sess["t"] >= MAX_MOVES:
            sess["status"] = "timeout"
            raise SessionError("Session reached maximum moves (60)")

        state = sess["state"]
        plan_result = plan_next_move(state)
        chosen_idx = plan_result["chosen"]
        first_action = plan_result["candidates"][chosen_idx]["actions"][0]

        noise_row = sess["noise"][sess["t"]]
        next_state, info = step(state, first_action, noise_row, turn_rate=sess["turn_rate"])
        surprise_val = float(surprise(state, first_action, next_state))

        sess["t"] += 1
        sess["state"] = next_state

        if info["collision"]:
            sess["status"] = "collision"
        elif info["reached_goal"]:
            sess["status"] = "goal"
        elif sess["t"] >= MAX_MOVES:
            sess["status"] = "timeout"
        else:
            sess["status"] = "running"

        return {
            "t": sess["t"],
            "candidates": plan_result["candidates"],
            "chosen": chosen_idx,
            "imagined": plan_result["imagined"],
            "predicted_next": plan_result["predicted_next"],
            "actual": {
                "state": copy.deepcopy(next_state),
                "collision": bool(info["collision"]),
                "reached_goal": bool(info["reached_goal"]),
            },
            "surprise": surprise_val,
            "status": sess["status"],
        }

    def counterfactual(self, session_id, plans):
        sess = self.get(session_id)
        if not isinstance(plans, list) or not (1 <= len(plans) <= 2):
            raise SessionError("plans must contain 1 or 2 action lists")
        for plan in plans:
            if not isinstance(plan, list) or not (1 <= len(plan) <= 10):
                raise SessionError("Each plan must have 1 to 10 actions")
            if not all(isinstance(a, int) and not isinstance(a, bool) and 0 <= a <= 4 for a in plan):
                raise SessionError("Actions must be integers in 0..4")

        from world_model.world_model import imagine

        state = sess["state"]
        predicted = imagine(state, plans)
        actual = [
            run(state, plan, sess["seed"], t=sess["t"], turn_rate=sess["turn_rate"])
            for plan in plans
        ]
        return {"predicted": predicted, "actual": actual}
