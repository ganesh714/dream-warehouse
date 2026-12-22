# PS9 Application Progress & Handover Notes for Gani

**Date:** December 22, 2026  
**Project:** IGNITE 2026 — PS9: AI World Model for Physical Reality Prediction and Counterfactual Simulation  
**Repo:** `dream-warehouse`

---

## 1. Current Status Summary

The entire **application side** (simulator integration, FastAPI backend, risk-aware planner, React + Canvas UI, automated API tests, sample data, README, and Docker packaging) is **implemented and verified** against the stand-in `world_model` (`MODEL_VERSION = "fake"`).

We are ready to drop in your `world_model/` package at **Handover 1** and **Handover 2**, verify the contract and behavior, and deploy the live URL.

---

## 2. What Has Been Built

### Project Layout
- `sim/warehouse.py` — Unmodified starter simulator (rules untouched).
- `world_model/` — Currently holds the stand-in `world_model.py` plus a placeholder `metrics.json` matching the agreed schema.
- `backend/` — FastAPI server, in-memory session manager, planner, and 3 scenarios.
- `frontend/` — React + Vite application compiled to `frontend/dist/` and served directly by FastAPI on the same origin.
- `tests/` — Starter tests (`test_warehouse.py`, `test_contract.py`) plus full backend integration suite (`test_api.py`).
- `sample_data/scenarios.json` — Exported starting states for the 3 scenarios.
- `Dockerfile`, `requirements.txt`, `README.md`, `.gitignore`.

### Backend & Planner (`backend/`)
- **`backend/scenarios.py`**: Implements the 3 benchmark scenarios with exact seeds and turn rates:
  - `clear_path`: `random_state(9022, 1, 1)`, `turn_rate = 0.10`
  - `busy_crossing`: `random_state(9005, 1, 4)`, `turn_rate = 0.10`
  - `erratic`: `random_state(9008, 1, 4)`, `turn_rate = 0.60`
- **`backend/planner.py`**:
  - Builds up to 5 candidate plans (`0` up, `1` down, `2` left, `3` right, `4` wait), skipping blocked/out-of-bounds first moves.
  - Extends each candidate up to 8 steps along shortest BFS paths (`sim.warehouse.distances`), stopping early upon reaching the goal, with deterministic tie-breaking (`0..3`).
  - Sends all candidates to `world_model.imagine(state, plans, n_futures=20)` in **one call** (never passes the session's real noise seed).
  - Scores each plan with `score = steps_to_goal + 10.0 * collision_risk` and picks the lowest score (ties keep order `0, 1, 2, 3, 4`).
  - Computes `predicted_next` as the most common step-1 position across imagined futures.
- **`backend/sessions.py`**:
  - Stores single-process in-memory sessions (`state`, `seed`, `t`, `turn_rate`, `status`, `make_noise(seed, 60)`).
  - Handles `/conflict` (`block`, `unblock`, `add_forklift`, `turn_forklift`) with HTTP 400 validation when a cell is occupied, 4 forklifts already exist, or blocking disconnects the goal.
  - Handles `/step` (executes only the chosen first action in `sim.warehouse.step`, calls `world_model.surprise()`, updates status to `running`, `goal`, `collision`, or `timeout` at 60 moves).
  - Handles `/counterfactual` (calls `imagine()` once and `sim.warehouse.run()` once per plan using the session's `seed` and `t`, without modifying the session).
- **`backend/main.py`**:
  - Exposes `GET /health`, `GET /scenarios`, `GET /metrics`, `POST /reset`, `POST /conflict`, `POST /step`, `POST /counterfactual`.
  - Serves the production React build (`frontend/dist`) and assets on the same port.

### Frontend (`frontend/src/`)
- **Stand-in Banner**: Automatically shows a prominent red **Stand-in model, not AI** banner whenever `model_version === "fake"` (disappears automatically once your model sets a real `MODEL_VERSION`).
- **Autopilot (`pages/Autopilot.jsx`)**:
  - Scenario switcher (`Clear Path`, `Busy Crossing`, `Erratic Forklifts`), `Step`, `Play / Pause`, and `Reset` controls.
  - Interactive live grid tools (work before starting or while paused mid-run): `Block / Unblock`, `Add Forklift`, `Turn Forklift`, `Place Start`, `Place Goal`.
  - **Left Canvas (Imagination)**: Ghost robot/forklift paths, forklift occupancy probability heatmap across futures, future-step slider (`1..N`), and per-step model uncertainty bars.
  - **Right Canvas (Reality)**: Real robot, goal, shelf blocks, directional forklift IDs, and red mismatch outlines comparing `predicted_next` vs. reality.
  - **Move Panel & Surprise Meter**: Candidate move scores/risks (chosen move highlighted) and 5-step rolling `surprise` gauge (turns red when `avg > surprise_threshold`).
- **Counterfactual Mode (`pages/Counterfactual.jsx`)**:
  - Interactive action builder for Plan A and optional Plan B (1–10 actions each), displaying AI-predicted futures beside simulator reality with collision risk and goal/collision outcomes.
- **Metrics Page (`pages/Metrics.jsx`)**:
  - Training/evaluation stat cards, SVG line charts for 1–10 step `forklift_accuracy`, `forklift_error_cells`, and `robot_accuracy` across all baseline series, model limitations, and **Replay** buttons for every entry in `failure_cases`.

---

## 3. Verified Test Results (Stand-in Model)

All local checks passed after the latest build:
- `python -m tests.test_warehouse` -> **Passed** (`40000 steps`, `9179 steps/s`, turned `24.3%`, stood still `7.7%`, collisions `1.5%`).
- `python -m tests.test_contract` -> **Passed** (`contract ok, model_version = fake`).
- `npm run build` (in `frontend/`) -> **Passed** (built `frontend/dist/index.html` and assets).
- `python -m tests.test_api http://127.0.0.1:8019` -> **Passed** all 6 endpoints, conflict refusals, counterfactual invariance, and exact stand-in runs:
  - `clear_path`: `goal` in **13** moves
  - `busy_crossing`: `goal` in **17** moves
  - `erratic`: `collision` in **14** moves
- Verified FastAPI serves `GET /`, `/assets/index-BdNYtGY4.js`, and `GET /scenarios` with HTTP 200.

---

## 4. What We Need From You (Handover Integration Guide)

When you share **Handover 1** (single small model) and **Handover 2** (5-model ensemble + `metrics.json`):

1. **Package location**: We will replace the entire `world_model/` folder with yours.
   - `world_model/__init__.py`
   - `world_model/world_model.py` (exporting `MODEL_VERSION`, `imagine`, `surprise`)
   - Your ONNX model file(s) and any helpers inside `world_model/`
   - `world_model/metrics.json` (if omitted in Handover 1, `/metrics` safely returns empty placeholder defaults)
2. **Contract reminders**:
   - `MODEL_VERSION` must be a string other than `"fake"` (e.g., `"onnx-v1"`) so the UI hides the stand-in warning banner.
   - `imagine(state, plans, n_futures=20, seed=42)` receives up to **5 plans** of varying lengths (**1 to 8** steps in Autopilot, **1 to 10** steps in Counterfactual) in a single call. Outputs must be plain JSON-serializable Python types (`list`, `int`, `float`, `dict`, `str`, `None`) and deterministic for the same `seed`.
   - `surprise(state, action, next_state)` must return a non-negative Python `float` (`>= 0.0`).
   - `metrics.json` `failure_cases` entries (`{title, note, state, plan, seed}`) power the **Replay** buttons on the Metrics page (if `plan` is non-empty, Replay opens Counterfactual mode preloaded with that plan; otherwise it loads the state in Autopilot).
3. **CPU Performance & Dependencies**:
   - The deployed container runs on a **CPU-only host** (`python:3.12-slim`, single `uvicorn` worker).
   - Target latency is **< 1 second per `/step`** call (for up to 5 plans × 8 steps × 20 futures). If inference is slower on CPU, let us know and we can adjust `n_futures` from `20` to `10` (kept as a multiple of 5 for your 5-model ensemble).
   - We will add `onnxruntime` to `requirements.txt` at Handover 1 — let us know if your `world_model/` requires any additional pip packages.

---

## 5. Next Steps Together

1. **Handover 1**: Drop in initial `world_model/`, add `onnxruntime` to `requirements.txt`, run `python -m tests.test_contract` and `python -m tests.test_api`, and verify first live deployment.
2. **Handover 2**: Drop in final 5-model `world_model/` + populated `metrics.json`, verify that `clear_path`, `busy_crossing`, and `erratic` each demonstrate their intended behavior with the trained AI, and verify Metrics charts and Failure Case replays.
3. **Final Check & Rehearsal**: Mobile layout hand-check in browser, live public URL check (`python -m tests.test_api https://your-app-url`), and demo run-throughs.
