# 6. Evaluation and results

[Back to all documents](../README.md#documentation)

All results come from our simulator. They show how well the system works in this simulated world, not in a real warehouse.

## 6.1 Two questions

1. **Are the predictions accurate?** Tested with fixed plans in 500 warehouses.
2. **Do they help the robot?** Tested with full runs in 200 warehouses.

None of these warehouses was used in training.

## 6.2 Prediction accuracy

**Method**

1. Take one starting state with 3 forklifts in each of the 500 test warehouses.
2. Make a random plan of 10 steps and play it once in the simulator. That is the truth.
3. Predict the same plan with each method.
4. Compare step by step. Steps after a real collision are left out.

| Method | How it predicts |
| --- | --- |
| **World model** | 50 imagined futures |
| **No change** | Everything stays where it is |
| **Straight line** | Forklifts keep driving straight and stop at walls |
| **Best possible** | 50 runs of the simulator itself, with other random numbers |

"Best possible" matters because forklifts turn at random. Even a perfect predictor cannot reach 100%.

### Forklifts in exactly the right cell (higher is better)

| Steps ahead | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| No change | 1.7% | 12.0% | 1.5% | 9.3% | 1.0% | 7.5% | 1.5% | 6.3% | 1.1% | 5.9% |
| Straight line | 72.9% | 54.7% | 38.0% | 29.5% | 20.8% | 14.6% | 10.3% | 8.3% | 6.5% | 5.8% |
| **World model** | **80.1%** | **63.4%** | **49.7%** | **42.7%** | **34.4%** | **26.3%** | **21.9%** | **18.6%** | **15.8%** | **11.8%** |
| Best possible | 80.5% | 65.0% | 51.8% | 42.7% | 34.7% | 27.9% | 23.0% | 20.1% | 16.4% | 13.4% |

### Average distance from the real position, in cells (lower is better)

| Steps ahead | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| No change | 0.98 | 1.73 | 2.48 | 3.05 | 3.59 | 3.97 | 4.32 | 4.62 | 4.92 | 5.16 |
| Straight line | 0.35 | 0.87 | 1.51 | 2.12 | 2.75 | 3.32 | 3.86 | 4.34 | 4.76 | 5.16 |
| **World model** | **0.35** | **0.85** | **1.45** | **1.98** | **2.52** | **3.01** | **3.41** | **3.79** | **4.12** | **4.40** |
| Best possible | 0.34 | 0.82 | 1.42 | 1.97 | 2.52 | 2.98 | 3.39 | 3.77 | 4.09 | 4.40 |

![Charts from the Results page](images/charts.png)

**What this shows**

- The world model is better than both simple methods at every step.
- It stays close to the best possible score, so a larger model could gain only a little.
- One step ahead, driving straight is already a good guess, so the distance error is almost equal. The gap grows with the horizon.
- Predictions get worse the further ahead they look. That is normal in a random world, and it is why the robot plans again after every move.
- The robot's own position was predicted correctly in every test step, because its movement has no randomness.

**How many futures become one guess:** accuracy uses the most common cell. Distance uses the middle position, which is the best guess for a small distance. The world model and "best possible" are treated the same way.

## 6.3 Are the risk numbers honest?

If the model says 20%, a collision should happen about 20% of the time. In the same 500 runs:

| | |
| --- | --- |
| Runs with a real collision | 17.0% |
| Average predicted risk | 16.9% |
| Average risk when a collision happened | 43% |
| Average risk when none happened | 12% |

On average the risk is almost exactly right, and it is clearly higher before real collisions. This checks the average only, not every risk level separately.

## 6.4 Does it help the robot?

200 random warehouses with 4 forklifts and a 10% turn rate. Every planner faces the same warehouses and the same luck.

| Planner | Collisions | 95% range | Average moves to the goal |
| --- | --- | --- | --- |
| Shortest path, no prediction | 60 of 200 (30%) | 24% to 37% | 11.6 |
| Assume forklifts drive straight | 28 of 200 (14%) | 10% to 20% | 12.9 |
| **Trained world model** | **13 of 200 (6.5%)** | 4% to 11% | 13.8 |

- Safety costs about 2 extra moves compared with the shortest path.
- Average moves count only the runs that reached the goal, so the three groups differ slightly.

```bash
python -m ml.compare_planners
```

## 6.5 Does the surprise alarm work?

| Situation | Alarm on |
| --- | --- |
| Normal forklifts (10% turn rate) | 5% of the time |
| Erratic forklifts (60% turn rate) | 99% of the time |

The 5% is by design, because the threshold was set at the 95th percentile of these normal runs.

## 6.6 Failure cases

These are real test runs. The **Results** page can replay each one.

| Case | What went wrong |
| --- | --- |
| **Unexpected turn** | A forklift turned at step 1, and none of the 50 imagined futures had it there |
| **Two forklifts close together** | The same, with another forklift nearby |
| **Missed collision** | The robot was hit at step 7, but none of the 50 futures in the test had a collision |

The live replay uses 20 futures with other random numbers, so its percentages can differ slightly.

## 6.7 Limitations

- The model learned a small simulated warehouse, not a real one.
- It reduces collisions but does not prevent all of them.
- **It cannot see how often forklifts turn.** When the turn rate rises from 10% to 60%, accuracy one step ahead falls from 80% to 37%. Model disagreement can stay low while this happens, so watch the surprise meter.
- It draws each forklift separately, so imagined forklifts can overlap.
- 0.02% of imagined forklift positions were inside a shelf. We did not block this by hand.
- The three demo scenarios were chosen because they show each behaviour clearly. Use the tables above for typical performance.

## 6.8 Repeat the evaluation

```bash
python -m ml.evaluate            # needs data/ and checkpoints/
```

We repeated it on the final exported networks and got exactly the same scores.
