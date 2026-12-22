# 4. Model architecture

[Back to all documents](../README.md#documentation)

## 4.1 What the model learns

> Given the warehouse now and the robot's action, how likely is each possible next step?

It returns **probabilities**, not one fixed answer. For a forklift with a free way ahead, it might give a high chance of driving straight and a small chance of each turn.

It is a **convolutional neural network (CNN)** trained from scratch. It is not a language model, and no pre-trained model was used.

## 4.2 The network

```mermaid
flowchart TB
    I["Input<br/>23 x 14 x 14"] --> C1["Conv 3x3, 32 channels, ReLU"]
    C1 --> C2["Conv 3x3, 32 channels, ReLU"]
    C2 --> C3["Conv 3x3, 32 channels, ReLU"]
    C3 --> C4["Conv 3x3, 32 channels, ReLU"]
    C4 --> C5["Conv 3x3, 32 channels, ReLU"]
    C5 --> H["Conv 1x1, 17 channels"]
    H --> CR["Remove the border<br/>17 x 12 x 12"]
    CR --> R["Robot<br/>144 scores"]
    CR --> F["Forklifts<br/>4 x 576 scores"]
```

| Layer | Output size | Parameters |
| --- | --- | --- |
| Input | 23 x 14 x 14 | 0 |
| Conv 1, 3x3 | 32 x 14 x 14 | 6,656 |
| Conv 2, 3x3 | 32 x 14 x 14 | 9,248 |
| Conv 3, 3x3 | 32 x 14 x 14 | 9,248 |
| Conv 4, 3x3 | 32 x 14 x 14 | 9,248 |
| Conv 5, 3x3 | 32 x 14 x 14 | 9,248 |
| Output, 1x1 | 17 x 14 x 14 | 561 |
| Remove border | 17 x 12 x 12 | 0 |
| **Total** | | **44,209** |

One prediction needs about 8.6 million multiplications. The five layers together let each cell see an 11x11 area around it.

### Input: 23 grids

The 12x12 floor gets a border of walls, so the network can see where the floor ends.

| Grids | Contents |
| --- | --- |
| 1 | Shelves and border |
| 1 | Robot |
| 16 | 4 forklifts x 4 headings |
| 5 | The robot's action, one full grid per action |

### Output: probabilities

| Output | Choices | Meaning |
| --- | --- | --- |
| Robot | 144 | Next cell |
| Each forklift | 576 | Next cell (144) x next heading (4) |

Each output is one softmax over all choices. So every object ends up in exactly one place, and there are no half-visible or doubled forklifts.

## 4.3 Why this design

| Choice | Reason |
| --- | --- |
| **Convolution, no dense layers** | Movement depends on nearby cells. A pattern learned in one corner works everywhere, also in new warehouses |
| **Heading as part of the state** | Without it, the model cannot know where a forklift will drive |
| **Predict positions, not images** | Clear and countable results, no blurry pictures |
| **Predict one step, then repeat** | One small model can look any number of steps ahead |
| **Small network** | It must run live on a CPU, and it is already close to the best possible score |

## 4.4 The ensemble: five networks

`model_0` to `model_4` have the same design and saw the same data. They differ in their random starting values and in the order of the examples. Because of that, they learned slightly different things.

They do two jobs:

1. **Create the futures.** Each network creates 4 of the 20 futures.
2. **Show doubt.** Where the five give different answers, the AI has not learned the situation well.

## 4.5 From one step to 20 futures

```mermaid
flowchart LR
    S["State now"] --> P["Network predicts<br/>probabilities"]
    P --> D["Draw one outcome<br/>at random"]
    D --> N["New imagined state"]
    N -->|"repeat for each step of the plan"| P
    N --> F["One future"]
```

- The outcome is **drawn** from the probabilities, not averaged. An average of "left" and "right" would be a place where the forklift never goes.
- Future number 7 uses the same random numbers in every plan, so plans are compared fairly.
- Many futures are in the same situation at first. Each different situation is calculated only once, which made decisions about twice as fast without changing any result.

**Collision risk** = futures with a collision / 20. It therefore moves in steps of 5%.

## 4.6 Three different signals

These are easy to mix up, so the app shows them separately:

| Signal | Question | How it is calculated | Where to see it |
| --- | --- | --- | --- |
| **Spread of futures** | How random is the world? | Share of futures in each cell | Heatmap on the Imagined floor |
| **Model disagreement** | Is the AI unsure? | How much the five networks differ | Bars under the Imagined floor |
| **Surprise** | Was the AI wrong just now? | How unlikely the real result was | Surprise meter |

**Model disagreement, exactly:** the entropy of the average prediction minus the average entropy of the five predictions, divided by ln(5). It is calculated on 4 futures per plan and averaged over the robot and forklifts. 0 means full agreement.

**Surprise, exactly:** the average of -ln(p) over all forklifts, where p is the probability that the five networks together gave to the real next cell and heading. The alarm compares the average of the last 5 moves with **0.958**. In normal test runs, only 5% of these averages are higher.

> Low disagreement does not mean the prediction is safe. All five networks can agree and still be wrong, for example when forklifts start to behave differently from the training data. That is why the surprise meter exists.

## 4.7 From PyTorch to the live app

| Step | What happens |
| --- | --- |
| Export | Each network becomes one `.onnx` file |
| Check | The same input goes through both versions. The largest difference was 0.0003 |
| Run | ONNX Runtime on the CPU with up to 2 threads |
| Contract test | `tests/test_contract.py` checks the format, repeatability and limits |

**Speed:** about 0.10 seconds per decision on average, measured on 2 CPU cores.

## 4.8 Where to find it in the code

| Topic | File |
| --- | --- |
| Input grids | `ml/encoding.py` (copied to `world_model/encoding.py`) |
| Network and loss | `ml/model.py` |
| Futures, risk, disagreement, surprise | `ml/world_model_onnx.py` (copied to `world_model/world_model.py`) |
