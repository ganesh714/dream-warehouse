# 11. User guide

[Documentation index](../README.md#documentation)

## 11.1 Interface

| Element | Description |
| --- | --- |
| Imagined (dark floor) | Futures predicted by the world model |
| Real (light floor) | Outcome produced by the simulator |
| Blue circle | Robot |
| Amber vehicle | Forklift, with the forks pointing in its heading |
| Green square | Goal |
| Amber cells with percentages | Predicted probability of a forklift in the cell |
| Red outline | Forklift position that differs from the prediction |
| Red circle with cross | Collision |

## 11.2 Walkthrough

**Autopilot**

1. Select **Busy crossing** in the Autopilot view.
2. Select **Step** eight times. At move 8 the robot waits, because moving right has a predicted collision risk of 95%.
3. Move the **Look ahead** slider to view later predicted steps.
4. Select **Play** to complete the run. The robot reaches the goal after 20 moves.

**Counterfactual analysis**

1. Select **Busy crossing** again and select **Step** seven times.
2. Open **What if?** and define the following plans:

| Plan | Actions | Predicted risk | Actual outcome |
| --- | --- | --- | --- |
| A | Right, Down, Right | 95% | Collision at step 1 |
| B | Wait, Down, Right, Right | 10% | No collision |

3. Select **Compare plans**. The Autopilot run remains unchanged.

**Changed behaviour**

1. Select **Erratic** and then **Play**. The forklifts turn six times as often as in the training data.
2. The number of incorrect predictions increases, and the surprise indicator exceeds its threshold.

## 11.3 Editing the environment

The environment can be edited before a run or while it is paused.

| Tool | Function |
| --- | --- |
| View only | No changes |
| Block cell | Adds or removes a shelf |
| Add forklift | Adds a forklift, up to a total of four |
| Turn forklift | Rotates a forklift clockwise by 90 degrees |
| Move start, Move goal | Changes the position and starts a new run |

Changes that would make the goal unreachable are rejected.

**Repeating and varying a run**

| Control | Floor | Forklift turns |
| --- | --- | --- |
| Reset | Unchanged, including changes made before the first move | Identical |
| New luck | Unchanged, including changes made before the first move | Different |
| New warehouse | New random layout, start and goal for the selected scenario | Different |
| Scenario buttons | Original scenario without changes | Identical |

Changes made during a run are discarded by Reset and New luck. New warehouses use layouts that were not part of the training, validation or test data.

## 11.4 Reference scenarios

| Scenario | Forklifts | Turn rate | Outcome |
| --- | --- | --- | --- |
| Clear path | 1 | 10% | Goal after 10 moves |
| Busy crossing | 4 | 10% | Goal after 20 moves, with a wait at move 8 |
| Erratic | 4 | 60% | Collision at move 13 |

The scenarios were selected to illustrate specific behaviour. Representative performance is reported in [Evaluation and results](06-evaluation-and-results.md).

## 11.5 Frequently asked questions

**Are the predictions learned or rule-based?**
The predictions are produced by neural networks trained on recorded transitions. Only the planner uses an explicit scoring rule, which keeps each decision explainable.

**Was a pre-trained model used?**
No. The networks were designed and trained for this project.

**Why is the one-step accuracy limited to about 80%?**
Forklifts turn at random. Repeated runs of the simulator itself, used as a predictor, reach about 80.5%.

**Why do collisions still occur?**
Some movements cannot be predicted, and in some situations every available action carries risk.

**What is the difference between model disagreement and surprise?**
Model disagreement is measured before a move and indicates uncertainty of the model. Surprise is measured after a move and indicates an unlikely outcome.

**Can the system be applied to a real warehouse?**
Not in its current form. It would require recorded movement data, a more detailed representation of the environment and additional safety systems.
