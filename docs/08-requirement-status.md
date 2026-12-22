# 8. Requirement status

[Documentation index](../README.md#documentation)

Status is reported using the BRAG scale:

| Status | Definition |
| --- | --- |
| 🔵 Blue | Completed and verified |
| 🟢 Green | On track |
| 🟠 Amber | Partially completed or known limitation |
| 🔴 Red | Not completed |

## 8.1 Problem statement requirements

| ID | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| 01 | Scoped simulated environment | 🔵 | 12x12 grid, five actions, up to four forklifts |
| 02 | Learned transition model | 🔵 | [Model architecture](04-model-architecture.md) |
| 03 | Simulator for training and test data | 🔵 | [Simulator and dataset](03-simulator-and-dataset.md) |
| 04 | Editable initial state and action sequence | 🔵 | Autopilot and What if? views |
| 05 | Prediction quality, uncertainty and limitations | 🔵 | Results view, [Evaluation](06-evaluation-and-results.md) |
| 06 | Held-out evaluation and error by horizon | 🔵 | 500 unseen layouts, 10 steps |
| 07 | Baseline comparison | 🔵 | No-change and straight-line baselines |
| 08 | Counterfactual comparison | 🔵 | What if? view |
| 09 | Documented, reproducible training | 🔵 | [Model building](05-model-building.md) |

## 8.2 General requirements

| ID | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| 01 | Functional and responsive application | 🔵 | Verified on desktop and mobile screen sizes |
| 02 | Public deployment | 🟠 | Container configuration available, publication pending |
| 02 | Local installation instructions | 🔵 | [Setup and deployment](10-setup-and-deployment.md) |
| 03 | Genuine implementation | 🔵 | Predictions are computed by the trained networks at run time |
| 04 | User interaction and test scenarios | 🔵 | Three reference scenarios and an editable environment |
| 05 | Metrics, assumptions and limitations | 🔵 | Results view, [Evaluation](06-evaluation-and-results.md) |

## 8.3 Known limitations

| Topic | Status | Description |
| --- | --- | --- |
| Residual collisions | 🟠 | 6.5% of evaluated runs |
| Changed forklift behaviour | 🟠 | Detected by the surprise indicator, no automatic adaptation |
| Session persistence | 🟠 | Active runs are not retained after a restart |
