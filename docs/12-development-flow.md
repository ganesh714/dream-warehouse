# 12. Development flow

[Documentation index](../README.md#documentation)

## 12.1 Overview

```mermaid
flowchart TB
    A["1. Problem definition and scope"] --> B["2. Interface contract<br/>and simulator specification"]
    B --> C["3a. Model building"]
    B --> D["3b. Application development"]
    C --> E["4. Initial integration<br/>one network"]
    D --> E
    E --> F["5. Final integration<br/>five networks"]
    F --> G["6. Performance and<br/>scenario calibration"]
    G --> H["7. Interface redesign"]
    H --> I["8. Verification and documentation"]
```

## 12.2 Workstreams

| Workstream | Responsibility | Deliverables |
| --- | --- | --- |
| Model building | Data generation, training, export, evaluation | `ml/`, `world_model/` |
| Application | Service, planner, interface, packaging | `backend/`, `frontend/`, `Dockerfile` |
| Shared | Simulator, interface contract, tests | `sim/`, `tests/` |

Parallel development was enabled by two measures:

- **Interface contract.** State format and model functions were defined before implementation.
- **Stand-in model.** The application was developed against a placeholder with the same interface, clearly labelled in the user interface, until the trained model was available.

## 12.3 Integration

```mermaid
sequenceDiagram
    participant M as Model building
    participant T as Test suite
    participant A as Application
    Note over M,A: Interface contract defined
    A->>A: Development with stand-in model
    M->>M: Training of an initial network
    M->>T: Contract test
    M->>A: Release onnx-v0 (one network)
    A->>T: API tests
    M->>M: Training of five networks and evaluation
    M->>T: Contract test
    M->>A: Release onnx-v1 (five networks)
    A->>T: Full regression test
```

Model releases are integrated by replacing the `world_model/` package. The application code depends only on the interface contract.

## 12.4 Quality gates

| Stage | Acceptance criterion |
| --- | --- |
| Simulator | Deterministic for a given seed, valid states over 40,000 steps |
| Dataset | No layout shared between training, validation and test sets |
| Initial network | Accuracy above the straight-line baseline |
| Export | Output equivalent to the original network |
| Application | All endpoints and reference scenarios verified |
| Final networks | Accuracy above both baselines at all 10 steps |
| Performance optimisation | Identical predictions for 513 test plans |
| Interface redesign | Unchanged scenario outcomes, no browser errors |
| Release | Published scores reproduced from the exported networks |

## 12.5 Milestones

| Date | Milestone |
| --- | --- |
| 22 December 2026 | Simulator, service, planner, initial interface and test suite |
| 22 December 2026 | Integration of model release onnx-v0 |
| 22 December 2026 | Integration of model release onnx-v1, evaluation and optimisation |
| 23 December 2026 | Interface redesign and responsive layout |
| 23 December 2026 | Training pipeline and documentation published |

## 12.6 Design evolution

| Iteration | Concept | Assessment |
| --- | --- | --- |
| 1 | Manual definition of two routes for every run | Required too much user input |
| 2 | Manual action sequence with optional comparison | Did not demonstrate autonomous decisions |
| 3 | Autonomous planning at every move, with a separate counterfactual view | Selected |

## 12.7 Resolved issues

| Issue | Cause | Resolution |
| --- | --- | --- |
| Predicted paths displayed from an incorrect position | State after the move used as origin | State before the move used |
| Turn rate reset after changing the goal | Parameter not transferred to the new run | Parameter retained |
| Premature surprise alarm | Threshold defined for averages of five moves | Alarm enabled after five moves |
| Overstated distance error of the world model | Most frequent cell used as estimate | Median position used |
| Increased decision time with the ensemble | Identical situations calculated repeatedly | Each situation calculated once |

## 12.8 Test strategy

| Test | Coverage |
| --- | --- |
| `tests/test_warehouse.py` | Simulator rules and determinism |
| `tests/test_contract.py` | Interface between model and application |
| `tests/test_api.py` | Endpoints and scenarios, local or deployed |
| `ml/evaluate.py` | Prediction quality on held-out layouts |
| `ml/compare_planners.py` | Effect of the world model on collision rate |
