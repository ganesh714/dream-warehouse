# 7. CRISP-DM process

[Back to all documents](../README.md#documentation)

CRISP-DM (Cross-Industry Standard Process for Data Mining) is a widely used way to organise data and AI projects. It has six phases, and teams often go back to an earlier phase when they learn something new.

```mermaid
flowchart LR
    B["1. Business<br/>understanding"] <--> D["2. Data<br/>understanding"]
    D --> P["3. Data<br/>preparation"]
    P <--> M["4. Modeling"]
    M --> E["5. Evaluation"]
    E --> G["6. Deployment"]
    E -.->|"what we learned"| B
```

## Phase 1: Business understanding

| Question | Answer |
| --- | --- |
| **Problem** | A robot that only reacts can drive into the path of a forklift |
| **Goal** | Predict possible futures and choose a safer move |
| **Users** | Hackathon judges now. Warehouse robot teams as a possible real use |
| **Success for the model** | Better than simple baselines in warehouses it has never seen |
| **Success for the robot** | Fewer collisions than planning without the model |
| **Constraints** | 25 hours, live app on a CPU, shared training hardware for model building only |

**Main risk:** building a simulator demo that only looks like AI. We avoided it by keeping the model and the simulator strictly apart.

## Phase 2: Data understanding

| Topic | Finding |
| --- | --- |
| **Source** | Our own simulator. No personal or outside data |
| **Size** | 339,079 training examples from 4,000 warehouses |
| **Randomness** | A forklift with a free way ahead turns 10% of the time, so 100% accuracy is impossible |
| **Rare events** | Only 1.5% of steps contain a collision, even with extra close starts |
| **Hidden information** | The turn rate is not visible in the state |

Details: [Simulator and dataset](03-simulator-and-dataset.md)

## Phase 3: Data preparation

- Split by warehouse, so test layouts are really new.
- Checked automatically that no layout appears in training and testing.
- Started about half of the runs with forklifts near one, to get more close meetings.
- Turned each state into 23 grids, with a wall border around the floor.
- Used the same conversion code for training and for the live app.

## Phase 4: Modeling

| Decision | Choice |
| --- | --- |
| **Type** | Convolutional network, because movement is local |
| **Output** | Probabilities for positions and headings |
| **Size** | 44,209 parameters, small enough for a CPU |
| **Doubt** | Five networks with different random starts |
| **Training** | 30 epochs on an NVIDIA B200 |

Details: [Model architecture](04-model-architecture.md) and [Model building](05-model-building.md)

## Phase 5: Evaluation

| Success criterion | Result | Met? |
| --- | --- | --- |
| Better than "no change" | 80.1% against 1.7%, one step ahead | Yes |
| Better than "straight line" | Better at all 10 steps, in accuracy and distance | Yes |
| Close to the best possible | 80.1% against 80.5%, one step ahead | Yes |
| Honest risk values | 16.9% predicted, 17.0% real, on average | Yes |
| Fewer collisions | 6.5%, against 30% without prediction | Yes |

**Reviewing our own method:** our first distance score used the most common cell as the guess, which was unfair to any method that predicts several outcomes. We changed it to the middle position, for the world model and for "best possible" alike.

Details: [Evaluation and results](06-evaluation-and-results.md)

## Phase 6: Deployment

- Exported to ONNX and checked against PyTorch.
- One Docker container with the API, the app and the models.
- Tests for the simulator, the model format and the API. The API test also runs against a live address.
- The surprise meter works as simple monitoring: it shows when the world no longer matches the training data.

Details: [Setup and deployment](10-setup-and-deployment.md)

## What each round taught us

| We noticed | We changed |
| --- | --- |
| One quick model was already close to the best possible | Kept the network small and spent the time on five networks and the app |
| Five networks made each move slower | Calculated repeated situations only once. Same results, about twice as fast |
| The Imagined floor started from the wrong moment | It now always shows the state before the move |
| The surprise alarm could switch on after one move | It now waits for 5 moves, like the test that set its limit |

## Next steps

1. Learn the turn rate from recent movements, so the model can adapt to erratic forklifts.
2. Let the planner try more routes, not only shortest paths.
3. Predict forklifts together, so they cannot overlap.
4. Test with recorded movements from a real warehouse.
