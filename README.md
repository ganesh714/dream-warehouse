# Dream Warehouse

**A learned world model for predictive robot navigation and counterfactual simulation**

IGNITE 2026 | Problem Statement 9: AI World Model for Physical Reality Prediction and Counterfactual Simulation

![Autopilot view: predicted futures on the left, simulator outcome on the right](docs/images/autopilot.png)

## Summary

Dream Warehouse is a web application in which a robot navigates a 12x12 warehouse shared with moving forklifts. Before each move, a learned world model predicts 20 possible futures for every available action. A planner selects the action with the best balance between progress and collision risk. An independent simulator then executes the move, and the application compares the prediction with the actual outcome.

## Key results

| Measure | Result |
| --- | --- |
| Collision rate, no prediction | 30% of 200 simulated runs |
| Collision rate, learned world model | **6.5%** of the same 200 runs |
| Forklift prediction accuracy, one step ahead | **80.1%** (estimated upper limit: 80.5%) |
| Model | Ensemble of 5 convolutional networks, 44,209 parameters each |
| Training data | 339,079 transitions from 4,000 generated warehouses |
| Decision time | About 0.1 seconds on two CPU cores |

All results were obtained in simulation on warehouse layouts excluded from training.

## Features

- **Autopilot:** step-by-step navigation with predicted futures, risk scores and actual outcomes
- **Interactive environment:** editable shelves, forklifts, start position and goal
- **Counterfactual analysis:** comparison of two action sequences under identical conditions
- **Transparency:** uncertainty, surprise detection, baselines, failure cases and limitations

## Documentation

| Document | Content |
| --- | --- |
| [1. Project overview](docs/01-project-overview.md) | Problem, objectives, scope and terminology |
| [2. System architecture](docs/02-system-architecture.md) | Components, data flow and design decisions |
| [3. Simulator and dataset](docs/03-simulator-and-dataset.md) | Environment rules, data generation and structure |
| [4. Model architecture](docs/04-model-architecture.md) | Network design, sampling and uncertainty |
| [5. Model building](docs/05-model-building.md) | Training procedure and reproducibility |
| [6. Evaluation and results](docs/06-evaluation-and-results.md) | Methodology, results and limitations |
| [7. CRISP-DM process](docs/07-crisp-dm.md) | Project methodology by phase |
| [8. Requirement status](docs/08-requirement-status.md) | Requirement traceability with BRAG status |
| [9. API reference](docs/09-api-reference.md) | Endpoints and data formats |
| [10. Setup and deployment](docs/10-setup-and-deployment.md) | Installation, testing and deployment |
| [11. User guide](docs/11-user-guide.md) | Application walkthrough and frequently asked questions |
| [12. Development flow](docs/12-development-flow.md) | Workstreams, integration and quality gates |
| [13. Heilmeier assessment](docs/13-heilmeier-catechism.md) | Purpose, relevance, risks and success criteria, with sources |

The interface specification is documented in [DESIGN.md](DESIGN.md).

## Quick start

Requirements: Python 3.12 and Node.js 22.

```bash
pip install -r requirements.txt
cd frontend
npm install
npm run build
cd ..
python -m uvicorn backend.main:app --port 8000
```

The application is then available at http://127.0.0.1:8000.

## Repository structure

| Path | Content |
| --- | --- |
| `sim/` | Warehouse simulator |
| `world_model/` | Trained networks (ONNX), inference code and evaluation results |
| `backend/` | FastAPI service, planner, sessions and scenarios |
| `frontend/` | React application |
| `ml/`, `train_ps9.ipynb` | Data generation, training, export and evaluation |
| `tests/` | Simulator, model contract and API tests |
| `sample_data/` | Initial states of the reference scenarios |
| `docs/` | Project documentation |

## Technology

React 19, Vite, FastAPI, ONNX Runtime, NumPy, PyTorch and Docker.
