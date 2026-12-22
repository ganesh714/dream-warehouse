# 1. Project overview

[Back to all documents](../README.md#documentation)

## The problem

A robot in a busy warehouse shares the floor with forklifts. If it only reacts to what it sees now, it can drive into the path of a forklift that is about to turn. It needs to ask: *"What could happen next if I move, wait or take another way?"*

Problem Statement 9 asks for an application that:

- learns how a simple environment changes over time
- predicts future states
- lets people test "what if" actions
- compares the predictions with what a simulator really does

## Our solution

Dream Warehouse has three separate parts:

| Part | Question it answers | How |
| --- | --- | --- |
| **World model** | What could happen? | Five trained neural networks |
| **Planner** | Which move is best? | Simple, readable scoring rule |
| **Simulator** | What really happens? | Fixed rules plus random events |

The world model learned only from recorded examples. It was never given the simulator's movement rules.

## What people can do

| Page | What it offers |
| --- | --- |
| **Autopilot** | Watch the robot imagine, decide and move. Block cells, add or turn forklifts, move the start or goal |
| **What if?** | Compare two action plans from the same moment, with the same forklifts and the same luck |
| **Results** | See accuracy, error over time, baselines, failure cases and limitations |

**What if?** Plan A is hit, Plan B is safe. Left is the prediction, right is what really happened.

![Two plans compared](images/what-if.png)

**Erratic scenario.** The forklifts behave differently from training. The robot is hit, wrong predictions are marked in red, and the surprise alarm is on.

![Erratic scenario](images/erratic.png)

## Scope

| Included | Not included |
| --- | --- |
| One 12x12 grid warehouse | Real warehouse maps or camera images |
| One robot, 0 to 4 forklifts | Several robots working together |
| Five actions: up, down, left, right, wait | Speed, acceleration or turning time |
| Simulated training and testing | Testing on a physical robot |

## Terms

| Term | Meaning |
| --- | --- |
| **World model** | An AI model that predicts how an environment changes after an action |
| **Future** | One imagined run of up to 10 steps |
| **Horizon** | How many steps ahead a prediction looks |
| **Collision risk** | Share of the 20 imagined futures that contain a collision |
| **Counterfactual** | "What would have happened if the robot had done something else?" |
| **Ensemble** | Several models trained separately and used together |
| **Model disagreement** | How much the five networks differ. High means the AI is unsure |
| **Surprise** | How unlikely the real outcome was, according to the model |
| **Turn rate** | Chance that a forklift turns on its own in each step |
