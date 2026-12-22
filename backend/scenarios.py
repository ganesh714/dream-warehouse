"""Predefined scenarios for PS9 demonstrations and testing."""
from sim.warehouse import TURN_RATE, random_state

SCENARIOS = {
    "clear_path": {
        "name": "clear_path",
        "label": "Clear Path",
        "description": "1 forklift, turn rate 0.10 — A simple success",
        "layout_seed": 9018,
        "state_seed": 1,
        "n_forklifts": 1,
        "turn_rate": TURN_RATE,
    },
    "busy_crossing": {
        "name": "busy_crossing",
        "label": "Busy Crossing",
        "description": "4 forklifts, turn rate 0.10 — The robot waits for a forklift it would otherwise hit",
        "layout_seed": 9044,
        "state_seed": 1,
        "n_forklifts": 4,
        "turn_rate": TURN_RATE,
    },
    "erratic": {
        "name": "erratic",
        "label": "Erratic Forklifts",
        "description": "4 forklifts, turn rate 0.60 — Predictions fail and surprise climbs",
        "layout_seed": 9002,
        "state_seed": 1,
        "n_forklifts": 4,
        "turn_rate": 0.60,
    },
}


def build_scenario(name: str):
    """Return (initial_state, turn_rate) for a named scenario."""
    if name not in SCENARIOS:
        raise KeyError(f"Unknown scenario: {name}")
    cfg = SCENARIOS[name]
    state = random_state(cfg["layout_seed"], cfg["state_seed"], cfg["n_forklifts"])
    return state, cfg["turn_rate"]
