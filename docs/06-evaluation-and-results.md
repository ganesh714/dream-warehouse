# 6. Evaluation and results

[Documentation index](../README.md#documentation)

All results were obtained in simulation. They do not represent measurements in a real warehouse.

## 6.1 Evaluation scope

| Evaluation | Question | Test set |
| --- | --- | --- |
| Prediction quality | How accurately are future positions predicted? | 500 runs in 500 held-out layouts |
| System performance | Does prediction reduce collisions? | 200 complete runs in 200 additional layouts |

None of these layouts was used for training.

## 6.2 Prediction quality

### Method

1. One initial state with three forklifts is generated for each of the 500 test layouts.
2. A random sequence of 10 actions is executed once in the simulator. This run is the reference.
3. Each method predicts the same sequence.
4. Predictions and reference are compared at every step. Steps after a collision in the reference run are excluded.

| Method | Description |
| --- | --- |
| World model | 50 predicted futures |
| No-change baseline | All objects remain at their initial positions |
| Straight-line baseline | Forklifts keep their heading and stop at obstacles |
| Estimated upper limit | 50 simulator runs with independent random events |

The estimated upper limit accounts for the random behaviour of the forklifts, which makes an accuracy of 100% impossible.

The predicted futures are reduced to one estimate per metric: the most frequent cell for accuracy and the median position for distance error. The same procedure is applied to the world model and the upper limit.

### Accuracy: share of forklifts predicted in the correct cell

| Horizon (steps) | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| No-change baseline | 1.7% | 12.0% | 1.5% | 9.3% | 1.0% | 7.5% | 1.5% | 6.3% | 1.1% | 5.9% |
| Straight-line baseline | 72.9% | 54.7% | 38.0% | 29.5% | 20.8% | 14.6% | 10.3% | 8.3% | 6.5% | 5.8% |
| **World model** | **80.1%** | **63.4%** | **49.7%** | **42.7%** | **34.4%** | **26.3%** | **21.9%** | **18.6%** | **15.8%** | **11.8%** |
| Estimated upper limit | 80.5% | 65.0% | 51.8% | 42.7% | 34.7% | 27.9% | 23.0% | 20.1% | 16.4% | 13.4% |

### Distance error: mean distance to the actual position in cells

| Horizon (steps) | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| No-change baseline | 0.98 | 1.73 | 2.48 | 3.05 | 3.59 | 3.97 | 4.32 | 4.62 | 4.92 | 5.16 |
| Straight-line baseline | 0.35 | 0.87 | 1.51 | 2.12 | 2.75 | 3.32 | 3.86 | 4.34 | 4.76 | 5.16 |
| **World model** | **0.35** | **0.85** | **1.45** | **1.98** | **2.52** | **3.01** | **3.41** | **3.79** | **4.12** | **4.40** |
| Estimated upper limit | 0.34 | 0.82 | 1.42 | 1.97 | 2.52 | 2.98 | 3.39 | 3.77 | 4.09 | 4.40 |

![Accuracy and distance error by horizon](images/charts.png)

### Findings

- The world model exceeds both baselines at every evaluated horizon.
- The results are close to the estimated upper limit.
- For one step, the distance error is similar to the straight-line baseline. The advantage increases with the horizon.
- Accuracy decreases with the horizon for all prediction methods, which supports replanning after every move.
- The position of the robot was predicted correctly at every evaluated step, because its movement is deterministic.

## 6.3 Collision risk

| Measure, 500 test runs | Value |
| --- | --- |
| Observed collision rate | 17.0% |
| Mean predicted risk | 16.9% |
| Mean predicted risk, runs with a collision | 43% |
| Mean predicted risk, runs without a collision | 12% |

The mean predicted risk is consistent with the observed collision rate. The analysis covers the overall mean and does not assess individual risk levels.

## 6.4 System performance

Configuration: 200 random layouts, four forklifts, turn rate 10%. All planners were evaluated under identical random events.

| Planner | Runs with a collision | 95% confidence interval | Mean moves to the goal |
| --- | --- | --- | --- |
| Shortest path without prediction | 60 of 200 (30%) | 24% to 37% | 11.6 |
| Straight-line prediction | 28 of 200 (14%) | 10% to 20% | 12.9 |
| **World model** | **13 of 200 (6.5%)** | 4% to 11% | 13.8 |

The mean number of moves includes only runs that reached the goal. Compared with the shortest path, the world model requires about two additional moves.

## 6.5 Surprise indicator

| Forklift behaviour | Share of evaluations above the threshold |
| --- | --- |
| Turn rate 10%, as in training | 5% |
| Turn rate 60% | 99% |

The threshold is defined as the 95th percentile of regular runs. The value of 5% therefore results from its definition.

## 6.6 Failure cases

| Case | Description |
| --- | --- |
| Unexpected turn | A forklift turned at step 1. None of the 50 predicted futures contained this position |
| Two forklifts close together | Incorrect prediction at step 1 with a second forklift nearby |
| Missed collision | A collision occurred at step 7. None of the 50 predicted futures contained a collision |

All cases can be replayed in the Results view. The replay uses 20 futures, so the displayed percentages may differ slightly.

## 6.7 Limitations

- The model was trained and evaluated only in a simplified simulation.
- Collisions are reduced but not eliminated.
- The turn rate is not observable by the model. An increase from 10% to 60% reduces the one-step accuracy from 80% to 37%.
- Forklifts are sampled independently, so predicted positions may overlap.
- 0.02% of the predicted forklift positions were located inside a shelf.
- The reference scenarios were selected to illustrate specific behaviour and do not represent average performance.

## 6.8 Reproduction

```bash
python -m ml.evaluate
python -m ml.compare_planners
```

The published prediction scores were reproduced exactly from the released networks. `ml.evaluate` requires the dataset and the training checkpoints, see [Model building](05-model-building.md).
