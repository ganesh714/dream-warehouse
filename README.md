# PS9: AI World Model for Physical Reality Prediction & Counterfactual Simulation

An interactive warehouse robotics application where an AI world model imagines multiple possible futures before every move, a risk-aware planner selects the safest efficient path, and the live simulator reveals reality side-by-side.

## Architecture Overview

```
BROWSER (React + Canvas)
  Autopilot | Counterfactual Mode | Metrics Page
        │
        │  JSON over HTTP
        ▼
BACKEND (FastAPI, single process)
  backend/main.py       REST endpoints & serves frontend/dist
  backend/sessions.py   In-memory session store, noise & conflicts
  backend/planner.py    Candidate plan builder & risk scoring
  backend/scenarios.py  3 benchmark scenarios (seeds 9022, 9005, 9008)
        │                              │
        │ imagine(), surprise()        │ step(), run()
        ▼                              ▼
WORLD MODEL (Predicts)          SIMULATOR (Reality)
  world_model/                    sim/warehouse.py
```

- **Strict separation**: Predictions come strictly from `world_model.imagine()`; `sim/warehouse.py` only plays ground-truth reality.
- **Planner rule**: Evaluates up to 5 first actions (`up`, `down`, `left`, `right`, `wait`), extends each up to 8 steps along shortest paths, calls `imagine()` once, and picks the lowest `score = steps_to_goal + 10 * collision_risk`.
- **Single-process deployment**: FastAPI serves both the JSON API and the compiled React SPA (`frontend/dist`) on a single port.

## Approach

1. **Multi-step Imagination**: Rather than guessing a single deterministic trajectory, the world model rolls out 20 stochastic futures per candidate plan and computes both `collision_risk` and ensemble `uncertainty`.
2. **Risk-Weighted Planning**: The planner balances speed (`steps_to_goal`) against safety (`10 * collision_risk`), causing the robot to pause or reroute around approaching forklifts.
3. **Reality vs. Imagination Telemetry**: After each executed move, the app highlights cell mismatches between `predicted_next` and actual positions and tracks `surprise` against `surprise_threshold`.
4. **Counterfactual "What-If" Simulation**: Users can test 1 or 2 alternative action sequences from the live state using the exact same simulator noise seed without mutating the active session.

## Test Scenarios

| Scenario | Setup | Story |
| --- | --- | --- |
| `clear_path` | `random_state(9022, 1, 1)`, turn rate `0.10` | Simple navigation to the goal (13 moves with stand-in) |
| `busy_crossing` | `random_state(9005, 1, 4)`, turn rate `0.10` | Robot waits/reroutes to avoid crossing forklifts (17 moves with stand-in) |
| `erratic` | `random_state(9008, 1, 4)`, turn rate `0.60` | Frequent unexpected turns raise mismatch & surprise (collision at 14 with stand-in) |

## Local Setup & Run Instructions

Run all commands from the repository root (`dream-warehouse/`).

### 1. Install dependencies & build the frontend

```bash
pip install -r requirements.txt
cd frontend
npm install
npm run build
cd ..
```

### 2. Run the application (single server)

```bash
python -m uvicorn backend.main:app --port 8000
```

Open `http://127.0.0.1:8000` in your browser.

For frontend hot-reload during development, run the backend on port 8000 and Vite in a second terminal:

```bash
cd frontend
npm run dev
```

### 3. Run the tests

```bash
python -m tests.test_warehouse
python -m tests.test_contract
python -m tests.test_api
```

For a deployed URL:

```bash
python -m tests.test_api https://your-app-url
```

## Model Handover Guide

When replacing the stand-in `world_model/` with a trained ONNX model package:

1. Replace the `world_model/` directory (`world_model.py`, model weights, and `metrics.json`).
2. Add `onnxruntime` to `requirements.txt`.
3. Verify the interface contract: `python -m tests.test_contract`.
4. Run API tests and verify `/health` no longer reports `"fake"`.

## Docker Deployment

```bash
docker build -t ps9-warehouse .
docker run -p 8000:8000 ps9-warehouse
```
