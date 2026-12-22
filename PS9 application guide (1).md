# PS9 application guide

Dec 22, 2026&#32;

## Project and your job

You build the application: simulator, backend, planner, interface and live deployment. The AI model arrives as a ready Python package, and a stand-in lets you start now.

**The project.** IGNITE 2026, Problem Statement 9: AI World Model for Physical Reality Prediction and Counterfactual Simulation. A robot must cross a 12x12 warehouse with moving forklifts. Before every move, the AI imagines several possible futures, a planner picks a safe move, and the app compares the prediction with what really happened.

| Part | Owner |
| --- | --- |
| Simulator, backend, planner, interface, deployment | You |
| Data, training, evaluation, `world_model/` package, `metrics.json` | Gani |

**Rules that must hold**

- Predictions come only from `imagine()`. Never use the simulator to predict, because that would fake the AI.
- The simulator plays only what really happens.
- Do not change the simulator’s rules. The model is trained on them, so any change means retraining.
- The live app runs on a CPU host. It gets no GPU.

**Start the new chat like this:** attach this document and `ps9_starter.zip`, then send:

```
Read the attached guide and starter code. I own the application part.
Build it step by step in the order given under "Build steps, handovers and submission".
Do not change the shared formats or the simulator rules.
Start with step 1 and stop after each check so I can run it.
```

## Shared formats

This section is identical in both guides. Change it only if both of you agree.

### Basics

- A position is `[row, col]`, and `[0, 0]` is the top left.
- Actions: `0` up, `1` down, `2` left, `3` right, `4` wait.
- Headings: `"up"`, `"down"`, `"left"`, `"right"`.
- The grid is 12x12 with 0 to 4 forklifts, using ids 0 to 3.
- A plan is a list of 1 to 10 actions. Plans in one call may have different lengths.

### State

```json
{
  "shelves": [[2, 3], [2, 4]],
  "robot": [11, 0],
  "goal": [0, 11],
  "forklifts": [
    {"id": 0, "pos": [5, 4], "heading": "right"}
  ]
}
```

A cell blocked by a judge is added to `shelves`.

### Model functions

```python
from world_model.world_model import imagine, surprise

imagine(state, plans, n_futures=20, seed=42)   # returns the dictionary below
surprise(state, action, next_state)            # returns a number, 0 or more
```

`surprise` is high when the model thought the real outcome was unlikely.

### What imagine() returns

This example is shortened to one plan of three steps and one future.

```json
{
  "model_version": "onnx-v1",
  "plans": [{
    "actions": [0, 0, 3],
    "collision_risk": 0.15,
    "uncertainty": [0.02, 0.06, 0.11],
    "futures": [{
      "robot": [[10, 0], [9, 0], [9, 1]],
      "forklifts": {"0": [[5, 5], [5, 6], [5, 7]]},
      "collision_step": null,
      "goal_step": null
    }]
  }]
}
```

| Field | Meaning |
| --- | --- |
| `collision_risk` | Share of futures that contain a collision, from 0 to 1 |
| `uncertainty` | How much the 5 models disagree at each step, from 0 to 1 |
| `robot`, `forklifts` | Positions after each action. The first entry is after action 1 |
| `collision_step`, `goal_step` | Index of the first collision or goal arrival, or `null` |

Real runs from the simulator’s `run()` have the same shape as one item in `futures`. Ignore positions after `collision_step`.

### metrics.json

```json
{
  "model_version": "onnx-v1",
  "training": {
    "layouts": 0, "transitions": 0, "models": 0,
    "parameters_per_model": 0, "epochs": 0, "seeds": []
  },
  "test": {"layouts": 0, "runs": 0},
  "horizon": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  "forklift_accuracy": {
    "world_model": [], "no_change": [], "straight_line": [], "best_possible": []
  },
  "forklift_error_cells": {
    "world_model": [], "no_change": [], "straight_line": [], "best_possible": []
  },
  "robot_accuracy": {"world_model": [], "no_change": []},
  "surprise_threshold": 0.0,
  "failure_cases": [{"title": "", "note": "", "state": {}, "plan": [], "seed": 0}],
  "limitations": [""]
}
```

The zeros and empty lists are placeholders, not results. Each score list holds 10 numbers, one per step. Accuracy runs from 0 to 1, and error is in grid cells.

## Simulator

The simulator is already written and tested in `sim/warehouse.py`. You own it from here, and its job is to play what really happens.

Each step happens in this order:

1. The robot moves. A shelf or the grid edge blocks it, so it stays put.
2. Forklifts then move one at a time, lowest id first.
3. A forklift turns if its way is blocked by a shelf or edge. Otherwise it turns with a 10% chance. The new heading is picked at random from the open directions.
4. It drives one cell in its heading, unless another forklift is there.
5. If the robot is directly ahead, the forklift stops half the time. Otherwise it hits the robot.
6. A collision means the robot and a forklift share a cell or swap cells.

Rule 5 matters for the pitch: the robot’s choice changes what the forklifts do, so “what if” questions have real answers.

| Function | Use in the app |
| --- | --- |
| `random_state(layout_seed, seed, n_forklifts)` | Create a starting state |
| `make_noise(seed, n_steps)` | All the luck for one session |
| `step(state, action, noise_row, turn_rate)` | Play one real move. Returns `next_state, info` |
| `run(state, actions, seed, t, turn_rate)` | Play a whole plan for Counterfactual mode |
| `distances(shelves, target)` | Shortest path lengths, for the planner |

`info` holds `collision`, `robot_blocked` and `reached_goal`.

Use layout seeds from 9000 upward in the app. The model never trains on those.

## Architecture and application flow

The app is one server: FastAPI answers the API calls and also serves the built React files. That gives you one public URL and no cross-origin setup.

### Architecture

```
BROWSER (React)
  Autopilot | Counterfactual mode | Metrics page
        |
        |  JSON over HTTP
        v
BACKEND (FastAPI, one process)
  main.py       endpoints, serves the React build
  sessions.py   state, seed, t, turn rate, status
  planner.py    builds plans, scores them, picks a move
        |                              |
        | imagine(), surprise()        | step(), run()
        v                              v
WORLD MODEL (predicts)          SIMULATOR (reality)
  world_model/                    sim/warehouse.py
  stand-in now, ONNX later
```

The world model and the simulator never call each other to make a prediction. Only the backend talks to both.

### Flow of one Autopilot move

1. The judge clicks **Step**, and React sends `POST /step` with the `session_id`.
2. `planner.py` builds up to five plans, one for each possible first move.
3. The backend sends all plans to `imagine()` in one call.
4. The planner scores the plans and picks the lowest score.
5. The backend plays only the first action, using `step()` and noise row `t`.
6. It compares the prediction with reality and calls `surprise()`.
7. It saves the new state, adds 1 to `t`, and updates `status`.
8. React draws the ghosts, the real move, the mismatches and the surprise value.
9. **Play** repeats this until `status` is no longer `running`.

### Flow of Counterfactual mode

1. The judge enters one or two action lists, and React sends `POST /counterfactual`.
2. The backend calls `imagine()` once with those plans.
3. It calls `run()` once per plan, with the same seed and `t`.
4. React shows predicted and real results side by side. The session stays as it was.

### Folder structure

```
ps9/
  sim/                     starter: simulator
    warehouse.py
  world_model/             starter: stand-in, replaced at each handover
    world_model.py
    metrics.json
  backend/                 yours
    main.py                endpoints, serves frontend/dist
    sessions.py            session storage
    planner.py             plans and scoring
    scenarios.py           the 3 scenarios and their seeds
  frontend/                yours
    src/
      api.js               all calls to the backend
      App.jsx
      pages/               Autopilot.jsx, Counterfactual.jsx, Metrics.jsx
      components/          GridCanvas.jsx, MovePanel.jsx, SurpriseMeter.jsx
  tests/                   starter
    test_warehouse.py      simulator rules
    test_contract.py       model format
    test_api.py            your backend
  ml/                      Gani's training code, not needed by the app
  sample_data/             a few saved states for the submission
  requirements.txt
  Dockerfile
  README.md
```

Run every Python command from the `ps9/` folder, so that `sim` and `world_model` can be imported.

## Backend and planner

Use FastAPI on a CPU host. The backend keeps each session, asks the model for futures, picks a move and plays it in the simulator.

### Session

Keep in memory: `state`, `seed`, `t` (moves played so far), `turn_rate` and `status`. Run one server process, because a second one would not see the same sessions.

Create `make_noise(seed, 60)` at the start and use row `t` for each real move. Never pass the session’s `seed` to `imagine()`, because the model must not see the real luck.

### Planner

The planner is ordinary code. Before every move:

1. Take each possible first move: up, down, left, right, wait. Skip moves into shelves or off the grid.
2. Extend each into a plan of up to 8 steps by following the shortest path to the goal. Stop the plan early if it reaches the goal.
3. Send all plans to `imagine()` in one call.
4. Score each plan. The lowest score wins:

```
score = steps_to_goal + 10 * collision_risk
```

`steps_to_goal` is 1 plus the shortest path length after the first move. Shelves are visible to the robot, so using them is fair.

**Ties:** keep the first plan in the order up, down, left, right, wait. When extending a plan, use the lowest action number among equally short paths. The expected test results depend on this.

Play only the first action of the winning plan, then repeat. End the session on a collision, on reaching the goal, or after 60 moves.

This rule was tried on 60 random warehouses with 4 forklifts. Without looking ahead, 15 runs crashed. With the stand-in model, 4 crashed. Those are simulator tests, not results from the trained AI.

### Endpoints

| Endpoint | Send | Get back |
| --- | --- | --- |
| `POST /reset` | `scenario`, or your own `state`, plus optional `seed` | `session_id`, `state`, `t`, `model_version` |
| `POST /conflict` | `session_id`, `type`, and `pos`, `id` or `heading` | `state` |
| `POST /step` | `session_id` | See below |
| `POST /counterfactual` | `session_id`, `plans` (1 or 2 action lists) | `predicted`, `actual` |
| `GET /metrics` | Nothing | The contents of `metrics.json` |
| `GET /health` | Nothing | `model_version` |

`seed` is 1 unless the request sends another. A new forklift takes the lowest free id. Calling `/step` on a finished session returns error 400.

**`/conflict` types:** `block`, `unblock`, `add_forklift`, `turn_forklift`. Return error 400 with a clear message if the cell is taken, there are already 4 forklifts, or the goal can no longer be reached.

**`/step` returns:**

```json
{
  "t": 1,
  "candidates": [
    {"actions": [0, 0, 3], "steps_to_goal": 9, "collision_risk": 0.15, "score": 10.5}
  ],
  "chosen": 0,
  "imagined": {"actions": [0, 0, 3], "collision_risk": 0.15, "uncertainty": [], "futures": []},
  "predicted_next": {"robot": [10, 0], "forklifts": {"0": [5, 5]}},
  "actual": {"state": {}, "collision": false, "reached_goal": false},
  "surprise": 0.4,
  "status": "running"
}
```

- `imagined` is the winning plan’s result from `imagine()`.
- `predicted_next` is the most common first position across the futures.
- `status` is `running`, `goal`, `collision` or `timeout`.

**`/counterfactual`:** `predicted` is the full `imagine()` answer. `actual` is a list with one `run(state, plan, seed, t, turn_rate)` result per plan. Both plans use the session’s seed, so they face the same luck. This call does not change the session.

## Interface and scenarios

Use React with a canvas for the grids. A judge should get a first result within two clicks.

### Autopilot (main screen)

1. The judge picks a scenario, or clicks to place the start and goal.
2. Optional: the judge blocks a cell, or adds or turns a forklift. This also works while paused in the middle of a run.
3. The judge clicks **Step** for one move, or **Play** to run to the goal.

| Area | Shows |
| --- | --- |
| Left grid: Imagination | Faint ghost paths from `futures`, plus a heatmap of where forklifts may be |
| Right grid: Reality | The real robot and forklifts |
| Move panel | Collision risk and score for each possible move, with the chosen one marked |
| Mismatches | Red outline where `predicted_next` differs from reality |
| Uncertainty | Small bar for each future step |
| Surprise meter | Average of the last 5 `surprise` values, red above `surprise_threshold` |

To build the heatmap, count how many futures place a forklift in each cell, then divide by the number of futures. Add a slider for the future step.

### Counterfactual mode (optional toggle)

The judge enters one or two action lists from the current state. Show both predicted futures beside both real results, with collision risk and whether each reached the goal. Autopilot must work without anyone opening this mode.

### Metrics page

- Line chart of accuracy and error for steps 1 to 10, with all four methods
- Training details, failure cases with a replay button, and limitations

### Scenarios

| Name | Setup | What it shows |
| --- | --- | --- |
| `clear_path` | 1 forklift, turn rate 0.10 | A simple success |
| `busy_crossing` | 4 forklifts, turn rate 0.10 | The robot waits or goes around |
| `erratic` | 4 forklifts, turn rate 0.60 | Predictions fail and surprise climbs |

Use these exact starting points. The state seed and session seed are both 1.

| Name | Starting state | Shortest path |
| --- | --- | --- |
| `clear_path` | `random_state(9022, 1, 1)` | 13 moves |
| `busy_crossing` | `random_state(9005, 1, 4)` | 16 moves |
| `erratic` | `random_state(9008, 1, 4)` | 20 moves |

The trained model may choose different moves, so check that each scenario still tells its story after handover 2. Judges can change everything from there.

If `model_version` is `"fake"`, show a large red banner: **Stand-in model, not AI**.

## Testing with the stand-in model

The whole app can be built and tested before the real model exists. The stand-in has the same functions and output, but it only assumes that forklifts drive straight.

**What the stand-in can and cannot show**

| Works now | Looks empty until the real model arrives |
| --- | --- |
| Plans, scoring and choosing a move | `uncertainty` is always 0 |
| Real moves, collisions and reaching the goal | `surprise` is always 0 |
| Mismatches, because real forklifts turn | All 20 futures are identical, so there is one ghost path |
| Counterfactual mode | `collision_risk` is only 0 or 1 |
| Error messages and scenarios | `metrics.json` holds zeros |

To design the uncertainty bars, surprise meter and charts, use made-up values in a separate React demo file. Never put them in the backend, and delete the file before submission.

**Run the tests**

```
pip install -r requirements.txt
pip install fastapi uvicorn

python -m tests.test_warehouse
python -m tests.test_contract

python -m uvicorn backend.main:app --port 8000
python -m tests.test_api                            (in a second terminal)
python -m tests.test_api https://your-app-url       (after deployment)
```

**Expected results with the stand-in**

| Scenario | Result | Moves |
| --- | --- | --- |
| `clear_path` | Goal | 13 |
| `busy_crossing` | Goal, after waiting once for a forklift | 17 |
| `erratic` | Collision | 14 |

These are exact, because every seed is fixed. If a number differs, check these first:

- The noise comes from `make_noise(1, 60)`, and move `t` uses row `t`, starting at 0.
- `erratic` passes `turn_rate=0.60` to both `step()` and `run()`.
- Ties follow the planner’s rule.
- A plan stops when it reaches the goal and is never longer than 8 steps.

**What test\_api.py checks:** all six endpoints, the three scenarios, refused conflicts, and that Counterfactual mode matches the simulator and leaves the session unchanged. With the real model it skips the exact results and still checks everything else.

**Check by hand in the browser**

- [ ] The red stand-in banner is visible
- [ ] A scenario plays to the end with **Play**
- [ ] Pausing, blocking a cell and continuing makes the robot take a new route
- [ ] Mismatches appear in red when a forklift turns
- [ ] Two plans in Counterfactual mode show different real results
- [ ] The layout works on a phone

## Build steps, handovers and submission

Build and deploy everything with the stand-in model first. The real model then replaces one folder. Hours count from when you both start.

| Step | Hours | Build | Check before moving on |
| --- | --- | --- | --- |
| 1 | 0 to 0.5 | Set up the project and run the starter tests | Both tests pass |
| 2 | 0.5 to 2 | Backend and planner with the stand-in | tests/test\_api.py passes with the stand-in |
| 3 | 2 to 2.5 | First deployment | The public URL opens on a phone |
| 4 | 2.5 to 5 | Autopilot screen | A full run plays, with ghosts and mismatches |
| 5 | 5 to 6 | Counterfactual mode | Two plans show predicted and real results |
| 6 | 6 to 7 | Metrics page and 3 scenarios | Each scenario tells its story |
| 7 | 7 to 8 | Final model, README, final deployment | No red banner on the live site |
| 8 | 8 to 10 | Testing, rehearsal, backup video | Two clean run-throughs |

**What you receive from Gani**

| Handover | About when | Contents |
| --- | --- | --- |
| Start | Hour 0 | `ps9_starter.zip`: simulator, stand-in model and tests |
| 1 | Hour 2.5 | Real `world_model/` folder with one small model |
| 2 | Hour 4.5 | Final folder with 5 models and `metrics.json` |

**At each handover:** replace the whole `world_model/` folder, run `python -m tests.test_contract`, add `onnxruntime` to the requirements, then deploy again.

**Speed:** aim for `/step` to answer within 1 second on the live host. If it is slower, lower `n_futures` from 20 to 10. Keep it a multiple of 5, because there are 5 models.

**Sleeping server:** free hosts may sleep when idle. Open the app a few minutes before judging.

**If you run late,** cut the surprise meter and animation polish first. Never cut predicted versus actual, Counterfactual mode or the metrics page.

**Submission checklist**

- [ ] Live public URL
- [ ] GitHub repository
- [ ] README with setup steps and local run instructions
- [ ] Architecture overview
- [ ] Sample data
- [ ] Short explanation of the approach
- [ ] At least 3 test scenarios
