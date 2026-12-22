# 1. Project overview

[Documentation index](../README.md#documentation)

## 1.1 Problem

Autonomous robots share warehouse floors with forklifts whose movements are only partly predictable. A robot that reacts only to the current situation may enter the path of a vehicle that is about to turn. Safe navigation requires an estimate of what is likely to happen next for each possible action.

## 1.2 Objectives

1. Learn how the warehouse environment changes over time from recorded data.
2. Predict multiple possible futures for a given action sequence.
3. Use these predictions to select safer robot actions.
4. Compare predicted and actual outcomes, including counterfactual actions.
5. Report prediction quality, uncertainty and limitations transparently.

## 1.3 Solution

The system consists of three independent parts:

| Part | Role | Method |
| --- | --- | --- |
| World model | Predicts possible futures | Ensemble of five trained neural networks |
| Planner | Selects the next action | Transparent scoring of progress and risk |
| Simulator | Produces the actual outcome | Rule-based environment with random events |

The world model is trained only on recorded transitions. The movement rules of the simulator are not part of the model.

## 1.4 Application

| View | Purpose |
| --- | --- |
| Autopilot | Shows prediction, decision and outcome for every move. The environment can be edited |
| What if? | Compares two action sequences from the same state under identical random events |
| Results | Presents accuracy, baselines, failure cases and limitations |

**Counterfactual analysis.** Two plans from the same state. The left side of each result shows the prediction, the right side the actual outcome.

![Counterfactual comparison of two plans](images/what-if.png)

**Distribution shift.** The forklifts behave differently from the training data. Incorrect predictions are marked, and the surprise indicator exceeds its threshold.

![Erratic scenario with collision](images/erratic.png)

## 1.5 Scope

| In scope | Out of scope |
| --- | --- |
| Grid warehouse of 12x12 cells | Real warehouse maps and sensor data |
| One robot and up to four forklifts | Coordination of several robots |
| Five actions: up, down, left, right, wait | Continuous speed and acceleration |
| Training and evaluation in simulation | Validation on physical robots |

## 1.6 Terminology

| Term | Definition |
| --- | --- |
| World model | Model that predicts how an environment changes after an action |
| Future | One predicted sequence of states for an action sequence |
| Horizon | Number of steps predicted ahead |
| Collision risk | Share of predicted futures that contain a collision |
| Counterfactual | Outcome of an alternative action sequence from the same state |
| Ensemble | Group of separately trained models used together |
| Model disagreement | Difference between the predictions of the ensemble members |
| Surprise | Measure of how unlikely the actual outcome was according to the model |
| Turn rate | Probability that a forklift changes direction spontaneously in one step |
