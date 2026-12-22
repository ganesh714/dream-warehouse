# 7. CRISP-DM process

[Documentation index](../README.md#documentation)

The project follows CRISP-DM (Cross-Industry Standard Process for Data Mining), an iterative methodology with six phases.

```mermaid
flowchart LR
    B["1. Business<br/>understanding"] <--> D["2. Data<br/>understanding"]
    D --> P["3. Data<br/>preparation"]
    P <--> M["4. Modeling"]
    M --> E["5. Evaluation"]
    E --> G["6. Deployment"]
    E -.->|"iteration"| B
```

## 7.1 Business understanding

| Aspect | Description |
| --- | --- |
| Problem | Reactive robots cannot anticipate forklift movements |
| Objective | Predict possible futures and select safer actions |
| Potential users | Developers and operators of warehouse robots |
| Success criterion, model | Higher accuracy than simple baselines on unseen layouts |
| Success criterion, system | Fewer collisions than planning without prediction |
| Constraints | 25-hour development period, inference on a standard CPU |
| Main risk | Dependence of predictions on the simulator. Mitigated by strict separation of model and simulator |

## 7.2 Data understanding

| Aspect | Finding |
| --- | --- |
| Source | Project simulator, no external or personal data |
| Volume | 339,079 training examples from 4,000 layouts |
| Randomness | Forklifts with a free path turn in 10% of steps, which limits the achievable accuracy |
| Class imbalance | Collisions occur in 1.5% of steps |
| Unobserved variable | The turn rate is not part of the state |

Reference: [Simulator and dataset](03-simulator-and-dataset.md)

## 7.3 Data preparation

- Separation of training, validation and test sets by layout, with automatic verification
- Increased share of close encounters between robot and forklifts
- Encoding of each state as 23 grid channels with a wall border
- Shared encoding module for training and inference

## 7.4 Modeling

| Decision | Selected approach |
| --- | --- |
| Model type | Convolutional network, suited to local movement patterns |
| Output | Probability distributions over positions and headings |
| Size | 44,209 parameters, suitable for CPU inference |
| Uncertainty | Ensemble of five networks |
| Training | 30 epochs with validation-based model selection |

References: [Model architecture](04-model-architecture.md), [Model building](05-model-building.md)

## 7.5 Evaluation

| Criterion | Result | Status |
| --- | --- | --- |
| Accuracy above the no-change baseline | 80.1% compared with 1.7%, one step ahead | Met |
| Accuracy above the straight-line baseline | Higher at all 10 steps | Met |
| Proximity to the estimated upper limit | 80.1% compared with 80.5%, one step ahead | Met |
| Average collision risk consistent with outcomes | 16.9% predicted, 17.0% observed | Met |
| Reduced collision rate | 6.5% compared with 30% without prediction | Met |

Reference: [Evaluation and results](06-evaluation-and-results.md)

## 7.6 Deployment

- Networks exported to ONNX and verified against the original implementation
- Single container for API, interface, planner and models
- Automated tests for local and deployed instances
- Surprise indicator for the detection of changed forklift behaviour

Reference: [Setup and deployment](10-setup-and-deployment.md)

## 7.7 Iterations

| Finding | Resulting change |
| --- | --- |
| A single small network was already close to the upper limit | Network size retained, effort directed to uncertainty and application |
| The ensemble increased the decision time | Repeated calculations removed, decision time reduced by about half with identical results |
| The most frequent cell is not a suitable estimate for distance error | Median position used for the world model and the upper limit |

## 7.8 Future work

1. Estimation of the turn rate from recent movements
2. Evaluation of alternative routes in addition to shortest paths
3. Joint prediction of all forklifts
4. Validation with recorded movements from a real warehouse
