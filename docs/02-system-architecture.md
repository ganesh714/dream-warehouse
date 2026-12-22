# 2. System architecture

[Documentation index](../README.md#documentation)

## 2.1 High-level architecture

The system is divided into an offline phase and an online phase. In the offline phase, the world model is trained and evaluated. In the online phase, the application uses the exported networks on a standard CPU.

```mermaid
flowchart TB
    subgraph OFF["Offline phase: model building"]
        SIM1["Simulator"] --> DATA["Recorded transitions"]
        DATA --> TRAIN["Training of 5 networks"]
        TRAIN --> EXPORT["Export to ONNX"]
        EXPORT --> EVAL["Evaluation on<br/>held-out layouts"]
    end
    subgraph ON["Online phase: application"]
        UI["React application"] <-->|"JSON over HTTP"| API["FastAPI service"]
        API --> PLAN["Planner"]
        PLAN -->|"prediction"| WM["World model"]
        API -->|"actual outcome"| SIM2["Simulator"]
    end
    EXPORT ==>|"ONNX networks"| WM
    EVAL ==>|"metrics.json"| API
```

## 2.2 Separation of prediction and outcome

> Predictions are produced only by the world model. Actual outcomes are produced only by the simulator.

This separation ensures that the reported prediction quality reflects the learned model:

- The prediction function `imagine()` does not call the simulation functions `step()` or `run()`. Only the definition of a collision is shared.
- The turn rate and the random seed of a run are not provided to the model.
- Predicted futures and actual runs use independent random numbers.

## 2.3 Components

| Component | Technology | Responsibility |
| --- | --- | --- |
| Frontend, `frontend/` | React 19, Vite, HTML canvas | Visualisation and user input |
| Service, `backend/main.py` | FastAPI | Endpoints, error handling, delivery of the frontend |
| Sessions, `backend/sessions.py` | Python | Run state, input validation, environment changes |
| Planner, `backend/planner.py` | Python | Plan generation, scoring and action selection |
| Scenarios, `backend/scenarios.py` | Python | Definition of the reference scenarios |
| World model, `world_model/` | ONNX Runtime, NumPy | Prediction, uncertainty and surprise |
| Simulator, `sim/warehouse.py` | Python, NumPy | Movement rules, random events, collisions |

## 2.4 Decision process

```mermaid
sequenceDiagram
    actor U as User
    participant F as Frontend
    participant B as Service
    participant P as Planner
    participant W as World model
    participant S as Simulator
    U->>F: Step
    F->>B: POST /step
    B->>P: Current state
    P->>P: Generate up to 5 plans
    P->>W: imagine(state, plans)
    W-->>P: 20 futures and risk per plan
    P-->>B: Plan with the lowest score
    B->>S: step(state, first action)
    S-->>B: Actual next state
    B->>W: surprise(state, action, next state)
    W-->>B: Surprise value
    B-->>F: Options, futures and outcome
    F-->>U: Updated view
```

Only the first action of the selected plan is executed. The process is repeated from the resulting state. This approach, known as receding-horizon planning, allows the robot to respond to unexpected events.

### Plan scoring

```
score = steps to goal + 10 x collision risk
```

The plan with the lowest score is selected. Each plan consists of one possible first action, followed by the shortest path to the goal, with a maximum length of 8 steps. An additional risk of 10% is equivalent to one additional step. Equal scores are resolved in the order up, down, left, right, wait.

**Example:** scenario Busy crossing, move 8

| First action | Steps to goal | Collision risk | Score |
| --- | --- | --- | --- |
| Up | 14 | 25% | 16.5 |
| Down | 12 | 25% | 14.5 |
| Right | 12 | 95% | 21.5 |
| **Wait** | 13 | 10% | **14.0** |

The robot waits. Following the shortest path through the lower cell would have resulted in a collision at the second step.

## 2.5 Counterfactual analysis

```mermaid
sequenceDiagram
    actor U as User
    participant B as Service
    participant W as World model
    participant S as Simulator
    U->>B: Plan A and plan B
    B->>W: imagine(state, plans)
    W-->>B: Predicted futures
    B->>S: run(state, plan A, seed)
    S-->>B: Actual outcome A
    B->>S: run(state, plan B, seed)
    S-->>B: Actual outcome B
    B-->>U: Predictions and outcomes
```

All random events of a run are derived from one seed. Both plans are therefore evaluated under identical random events, and differences between the outcomes result from the robot's actions. The active run is not modified.

## 2.6 Session lifecycle

```mermaid
stateDiagram-v2
    [*] --> running: POST /reset
    running --> running: POST /step
    running --> running: POST /conflict
    running --> goal: goal reached
    running --> collision: collision detected
    running --> timeout: 60 moves
    goal --> [*]
    collision --> [*]
    timeout --> [*]
```

A session contains the environment state, seed, number of executed moves, turn rate, status and the random events of the run.

## 2.7 Deployment view

```mermaid
flowchart LR
    USER["Browser"] -->|HTTPS| UV
    subgraph IMG["Container"]
        UV["Uvicorn"] --> FA["FastAPI"]
        FA --> ST["Frontend files"]
        FA --> MO["ONNX networks"]
        FA --> SI["Simulator"]
    end
```

| Resource | Requirement |
| --- | --- |
| Memory | About 120 MB (measured) |
| CPU | About 0.2 seconds of processor time per move with four forklifts |
| Database | Not required |
| Processes | One, because sessions are held in memory |

## 2.8 Design decisions

| Decision | Rationale | Trade-off |
| --- | --- | --- |
| Separate model, planner and simulator | Independent testing and explanation | Additional interfaces |
| Learned prediction with a rule-based planner | Every decision can be explained | Only shortest-path plans are considered |
| Sampled futures | Represents several possible outcomes | Higher computational cost |
| Ensemble of small networks | Provides an uncertainty estimate at CPU speed | More computation than a single network |
| ONNX for inference | Small installation and fast execution | Additional export step |
| Sessions in memory | Simple operation without stored user data | No persistence after a restart |
| Fixed random seeds | Reproducible scenarios and tests | Reference scenarios always run identically |

## 2.9 Error handling

| Condition | Behaviour |
| --- | --- |
| Selected cell is occupied | Request rejected with an explanation |
| Change would make the goal unreachable | Request rejected |
| More than four forklifts | Request rejected |
| Unknown session, for example after a restart | Status 404 with a prompt to reset |
| Invalid state or plan | Status 400 before processing |

## 2.10 Architectural limitations

- Horizontal scaling requires an external session store.
- Sessions are not removed automatically.
- Authentication and rate limiting are not implemented.
