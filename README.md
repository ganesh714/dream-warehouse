# Dream Warehouse

**An AI world model that lets a warehouse robot imagine the future before it moves.**

IGNITE 2026 | Problem Statement 9: AI World Model for Physical Reality Prediction and Counterfactual Simulation

**Live demo:** ADD_LIVE_URL_HERE | **Team:** ADD_TEAM_NAMES_HERE

![Imagined futures on the dark floor, reality on the light floor](docs/images/autopilot.png)

## In short

A robot must cross a 12x12 warehouse where forklifts sometimes turn at random. Before every move, a trained AI model imagines 20 possible futures for each option. A planner picks a move that is fast and has a low collision risk. A separate simulator then plays what really happens, and the app compares the two.

| | |
| --- | --- |
| **Collisions** | 30% of runs without prediction, **6.5% with our world model** (200 simulated runs) |
| **Prediction accuracy** | **80.1%** one step ahead, where the best possible is about 80.5% |
| **Model** | 5 convolutional networks, 44,209 parameters each, trained from scratch |
| **Data** | 339,079 training examples from 4,000 simulated warehouses |
| **Live app** | Runs on a normal CPU, about 0.1 seconds per decision on 2 cores |

All results come from our simulator. They are not real-world measurements.

## Documentation

| Document | Read it for |
| --- | --- |
| [1. Project overview](docs/01-project-overview.md) | The problem, our solution, scope and terms |
| [2. System architecture](docs/02-system-architecture.md) | High-level design, components, data flow, decisions |
| [3. Simulator and dataset](docs/03-simulator-and-dataset.md) | Warehouse rules, how data is made, its structure |
| [4. Model architecture](docs/04-model-architecture.md) | The network layer by layer, sampling, uncertainty |
| [5. Model building](docs/05-model-building.md) | Training environment, settings, how to repeat it |
| [6. Evaluation and results](docs/06-evaluation-and-results.md) | Method, all scores, failure cases, limitations |
| [7. CRISP-DM process](docs/07-crisp-dm.md) | How the project was run, phase by phase |
| [8. Requirement status (BRAG)](docs/08-requirement-status.md) | Every requirement with its status and evidence |
| [9. API reference](docs/09-api-reference.md) | Endpoints with examples |
| [10. Setup and deployment](docs/10-setup-and-deployment.md) | Run it locally, with Docker, or online |
| [11. Demo guide and questions](docs/11-demo-guide.md) | Demo script and answers for judges |
| [12. Development flow](docs/12-development-flow.md) | How we built it: work split, handovers, checks, timeline, fixes |

The visual design rules are in [DESIGN.md](DESIGN.md).

## Quick start

You need Python 3.12 and Node.js 22.

```bash
pip install -r requirements.txt
cd frontend && npm install && npm run build && cd ..
python -m uvicorn backend.main:app --port 8000
```

Open http://127.0.0.1:8000, choose **Busy crossing** and press **Play**.

## Repository map

| Folder | Contents |
| --- | --- |
| `sim/` | Simulator: the "real world" |
| `world_model/` | Five trained ONNX networks and the code that runs them |
| `backend/` | FastAPI server, planner, sessions, scenarios |
| `frontend/` | React app: Autopilot, What if?, Results |
| `ml/`, `train_ps9.ipynb` | Data generation, training, export, evaluation |
| `tests/` | Simulator, model format and API tests |
| `sample_data/` | Starting states of the three scenarios |
| `docs/` | Documentation |
