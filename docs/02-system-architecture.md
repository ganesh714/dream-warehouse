# 2. System architecture

[Back to all documents](../README.md#documentation)

## 2.1 The big picture

There are two separate phases. **Model building** happens once, before the app goes live. **The live app** runs all the time, on a CPU. The only things that pass from one to the other are the exported networks and their scores.

```mermaid
flowchart TB
    subgraph OFF["Model building phase (done once)"]
        SIM1["Simulator"] --> DATA["Recorded runs"]
        DATA --> TRAIN["Train 5 networks"]
        TRAIN --> EXPORT["Export to ONNX"]
        EXPORT --> EVAL["Test on unseen warehouses"]
    end
    subgraph ON["Live app (CPU, always running)"]
        UI["React app"] <-->|"JSON over HTTP"| API["FastAPI backend"]
        API --> PLAN["Planner"]
        PLAN -->|"What could happen?"| WM["World model"]
        API -->|"What really happens?"| SIM2["Simulator"]
    end
    EXPORT ==>|"model_0 to model_4.onnx"| WM
    EVAL ==>|"metrics.json"| API
```

## 2.2 The most important rule

> **Predictions come only from the world model. Reality comes only from the simulator.**

If the app used the simulator to predict, the AI would be fake. Three things keep them apart:

- `imagine()` never calls the simulator's `step()` or `run()`. It shares only the *definition* of a collision (`is_collision()`), which compares positions.
- The model never receives the turn rate or the random seed of the real run.
- The random numbers for imagined futures are separate from those of the real run.

## 2.3 Components

| Component | Technology | Responsibility |
| --- | --- | --- |
| **Frontend** `frontend/` | React 19, Vite, HTML canvas | Shows both floors, takes input, draws charts |
| **API** `backend/main.py` | FastAPI | Endpoints, errors, serves the built frontend |
| **Sessions** `backend/sessions.py` | Python, in memory | State of each run, input checks, floor edits |
| **Planner** `backend/planner.py` | Python | Builds plans, scores them, picks a move |
| **Scenarios** `backend/scenarios.py` | Python | Three fixed starting points |
| **World model** `world_model/` | ONNX Runtime, NumPy | `imagine()` and `surprise()` |
| **Simulator** `sim/warehouse.py` | Python, NumPy | Movement rules, random events, collisions |

FastAPI serves both the API and the built React files, so there is one address and one process to deploy.

## 2.4 What happens in one Autopilot move

```mermaid
sequenceDiagram
    actor J as Judge
    participant F as React app
    participant B as Backend
    participant P as Planner
    participant W as World model
    participant S as Simulator
    J->>F: Press Step
    F->>B: POST /step
    B->>P: Current state
    P->>P: Build up to 5 plans of up to 8 steps
    P->>W: imagine(state, plans)
    W-->>P: 20 futures and a risk for each plan
    P-->>B: Plan with the lowest score
    B->>S: step(state, first action)
    S-->>B: What really happened
    B->>W: surprise(state, action, real result)
    W-->>B: Surprise value
    B-->>F: Options, futures, prediction, reality
    F-->>J: Both floors, decision sentence, surprise
```

The robot plays **only the first action** of the best plan. Then it looks at the new situation and plans again. This is called receding-horizon planning. It lets the robot correct itself when a forklift does something unexpected.

### How the planner decides

```
score = steps to goal + 10 x collision risk        (the lowest score wins)
```

- For each possible first move, the plan continues along the shortest path to the goal.
- 10% extra risk costs the same as 1 extra step.
- Ties are settled in a fixed order: up, down, left, right, wait.

**Real example** (Busy crossing, move 8):

| Option | Steps to goal | Risk | Score |
| --- | --- | --- | --- |
| Up | 14 | 25% | 16.5 |
| Down | 12 | 25% | 14.5 |
| Right | 12 | 95% | 21.5 |
| **Wait** | 13 | 10% | **14.0** |

The robot waits. Down was one of the shortest routes, and following it would have ended in a collision on the second step.

## 2.5 What happens in a "What if?" comparison

```mermaid
sequenceDiagram
    actor J as Judge
    participant B as Backend
    participant W as World model
    participant S as Simulator
    J->>B: Plan A and Plan B
    B->>W: imagine(state, both plans)
    W-->>B: Predicted futures for A and B
    B->>S: run(state, plan A, same seed)
    B->>S: run(state, plan B, same seed)
    S-->>B: Two real results
    B-->>J: Predicted and real, side by side
    Note over B: The Autopilot run does not change
```

**Why the comparison is fair:** all random events of a run are created in advance from one seed. Both plans get the same random numbers at the same steps, so the only planned difference is the robot's actions. Forklifts can still react differently, because they may stop when the robot is in front of them.

## 2.6 Life of a session

```mermaid
stateDiagram-v2
    [*] --> running: POST /reset
    running --> running: POST /step
    running --> running: POST /conflict (edit the floor)
    running --> goal: Robot reaches the goal
    running --> collision: Forklift hits the robot
    running --> timeout: 60 moves played
    goal --> [*]
    collision --> [*]
    timeout --> [*]
```

A session holds the state, the seed, the number of moves played, the turn rate, the status and the prepared random numbers.

## 2.7 Deployment

```mermaid
flowchart LR
    USER["Browser"] -->|HTTPS| HOST["Hosting service"]
    subgraph IMG["One Docker container"]
        UV["Uvicorn, 1 process"] --> FA["FastAPI"]
        FA --> ST["Built React files"]
        FA --> MO["ONNX networks"]
        FA --> SI["Simulator"]
    end
    HOST --> UV
```

| Need | Value |
| --- | --- |
| Memory | About 120 MB measured |
| Processor | About 0.2 seconds of CPU time per move with 4 forklifts |
| Database | None. The app stores no user data |

## 2.8 Design decisions

| Decision | Reason | Cost |
| --- | --- | --- |
| Separate model, planner and simulator | Each can be explained and tested alone | More code than one large model |
| Learned model, simple planner | Judges can check exactly why a move was chosen | The planner tries only shortest-path plans |
| Sampled futures instead of one prediction | Shows several possible outcomes | More computation per move |
| Five small networks instead of one large one | Shows when the AI is unsure, still fast on a CPU | About twice the work of one network |
| ONNX instead of PyTorch in the app | Smaller install and fast CPU inference | One extra export step |
| Sessions in memory | Simple and fast, and no personal data is stored | Runs are lost after a restart, only one process |
| Fixed seeds everywhere | Every demo and test can be repeated | Demo scenarios always play the same way |

## 2.9 When something goes wrong

| Situation | What the app does |
| --- | --- |
| Editing a cell that is in use | Error 400, shown in plain words |
| Blocking the only way to the goal | Refused, so the robot is never trapped by an edit |
| Adding a fifth forklift | Refused, because the model supports four |
| The server restarted and the run is gone | Error 404, and the app asks for a reset |
| Invalid plan or state | Error 400 before any calculation starts |

## 2.10 Known limits of this design

- Only one server process can run, because sessions live in its memory.
- Old sessions are kept until the server restarts.
- There is no login or request limit. That is fine for a demo, but not for public production use.
