"""Predefined scenarios for PS9 demonstrations and testing."""
import random

from sim.warehouse import TURN_RATE, random_state

# Layout seeds from here on were never used in training, validation or testing.
RANDOM_LAYOUTS = (10_000, 1_000_000)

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


def build_scenario(name: str, new_layout: bool = False):
    """Return (initial_state, turn_rate) for a named scenario.

    With new_layout, the warehouse is random but keeps the scenario's number of
    forklifts and turn rate.
    """
    if name not in SCENARIOS:
        raise KeyError(f"Unknown scenario: {name}")
    cfg = SCENARIOS[name]
    layout_seed, state_seed = cfg["layout_seed"], cfg["state_seed"]
    if new_layout:
        layout_seed, state_seed = random.randrange(*RANDOM_LAYOUTS), random.randrange(1_000_000)
    return random_state(layout_seed, state_seed, cfg["n_forklifts"]), cfg["turn_rate"]
