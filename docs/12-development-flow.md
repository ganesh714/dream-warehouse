# 12. Development flow

[Back to all documents](../README.md#documentation)

This document shows how the project was built: who did what, in which order, how the parts were joined, and what we fixed on the way. For the data science view of the same work, see [CRISP-DM process](07-crisp-dm.md).

## 12.1 Overview

```mermaid
flowchart TB
    A["1. Choose the problem<br/>and limit the scope"] --> B["2. Agree on the data format<br/>and simulator rules"]
    B --> C["3a. Model building<br/>data, training, evaluation"]
    B --> D["3b. Application<br/>backend, planner, interface"]
    C --> E["4. First integration<br/>1 trained network"]
    D --> E
    E --> F["5. Final integration<br/>5 trained networks"]
    F --> G["6. Tune<br/>speed and demo scenarios"]
    G --> H["7. Redesign the interface"]
    H --> I["8. Test, document, deploy"]
```

## 12.2 How we split the work

| Track | Work | Result |
| --- | --- | --- |
| **Model building** | Data generation, network, training, export, evaluation | `ml/`, `world_model/` |
| **Application** | Backend, planner, sessions, interface, packaging | `backend/`, `frontend/`, `Dockerfile` |
| **Shared** | Simulator rules, data format, tests | `sim/`, `tests/` |

Both tracks could work at the same time because of two early decisions:

1. **A fixed format.** Before building, we agreed on what a state looks like and what `imagine()` and `surprise()` return.
2. **A stand-in model.** The application used a simple placeholder with the same format until the trained model was ready. It assumed that forklifts drive straight. A red banner showed that it was not the AI.

## 12.3 How the two tracks came together

```mermaid
sequenceDiagram
    participant M as Model building
    participant T as Shared tests
    participant A as Application
    Note over M,A: Agree on the format and the simulator rules
    A->>A: Build the app with the stand-in model
    M->>M: Record data, train one quick network
    M->>T: Contract test
    T-->>M: Format is correct
    M->>A: Handover 1: one network
    A->>T: API tests with the real model
    M->>M: Train five networks, test on 500 warehouses
    M->>A: Handover 2: five networks and scores
    A->>T: All tests again
    Note over M,A: Tune speed and scenarios together
```

At each handover, only the `world_model/` folder was replaced. No other application code had to change for the new model to run.

## 12.4 Steps and checks

We did not start the next step before the check was passed.

| # | Step | Check |
| --- | --- | --- |
| 1 | Simulator | The same seed gives exactly the same run. 40,000 random steps stay legal |
| 2 | Data | No warehouse layout is in both training and testing |
| 3 | One quick network, 8 epochs | Better than "forklifts drive straight" |
| 4 | Export | Same output as the original network |
| 5 | Backend and planner | The three scenarios end as expected through the API |
| 6 | First integration | Contract and API tests pass with the trained network |
| 7 | Five networks, 30 epochs | Better than both baselines at all 10 steps |
| 8 | Final integration | All tests pass, scenarios chosen again for the final model |
| 9 | Speed improvement | 513 plans give exactly the same predictions as before |
| 10 | Redesign | Same scenario results as before, no browser errors, works on a phone |
| 11 | Documentation | Final scores repeated from the exported networks |

## 12.5 Timeline

Taken from the repository history (22 and 23 December 2026, Indian time). Some steps were committed together after they were finished.

| Time | Milestone |
| --- | --- |
| 22 Dec, 18:08 | Simulator, stand-in model, backend, first interface and tests |
| 22 Dec, 19:00 | Handover 1 integrated: first trained network |
| 22 Dec, 19:59 | Handover 2 integrated: five networks and final scores |
| 22 Dec, 20:00 | Final demo scenarios |
| 22 Dec, 20:24 | Faster model code |
| 23 Dec, 00:50 to 01:14 | Interface redesign, clearer failure replays |
| 23 Dec, 03:29 | Training code and notebook added, better layout on small screens |
| 23 Dec, 03:36 | Full documentation |

## 12.6 How the design changed

Our first idea was not our final design:

| Version | Idea | Why it changed |
| --- | --- | --- |
| 1 | The user draws two routes, and the app compares them | Too much work before anything happens |
| 2 | The user gives one action list and may ask "what if?" | Simple, but the robot decided nothing |
| 3, final | The user sets start, goal and obstacles. The robot imagines and decides at every move. "What if?" is a separate page | Shows why a world model is useful |

## 12.7 Problems we found and fixed

| Problem | Cause | Solution |
| --- | --- | --- |
| Imagined forklifts seemed to move diagonally | The Imagined floor used the state after the move | It now uses the state before the move |
| Erratic forklifts became normal after moving the goal | The turn rate was lost when a new run started | The turn rate is now kept |
| The surprise alarm switched on after one move | The limit was measured on 5-move averages | The alarm now waits for 5 moves |
| The distance score looked worse than a simple baseline | The most common cell is a poor guess for distance | Distance now uses the middle position |
| Moves became slow with five networks | The same situation was calculated many times | Each situation is calculated once, about twice as fast |
| A forklift could be turned only once | Every click sent the same direction | Every click now turns it 90 degrees |
| Judges could add a shelf by accident | "Block cell" was selected at the start | "View only" is now selected |

## 12.8 Tests as a safety net

| Test | Protects |
| --- | --- |
| `tests/test_warehouse.py` | Simulator rules |
| `tests/test_contract.py` | The format between model and application |
| `tests/test_api.py` | All endpoints and scenarios, locally or on the live site |
| `ml/evaluate.py` | Prediction quality on unseen warehouses |
| `ml/compare_planners.py` | The benefit for the robot |

## 12.9 What we would do again

- **Agree on the format first.** It let both tracks work at the same time.
- **Take one small model through every step early.** It showed problems while they were still easy to fix.
- **Always compare with a simple baseline.** Without it, 80% accuracy would mean little.
- **Check scores that look strange.** That is how we found the unfair distance score.
