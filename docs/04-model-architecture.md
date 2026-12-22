# 4. Model architecture

[Documentation index](../README.md#documentation)

## 4.1 Task

The model estimates the probability distribution of the next environment state, given the current state and the robot's action.

The model is a convolutional neural network (CNN) trained from scratch. No pre-trained model was used.

## 4.2 Network design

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

One forward pass requires about 8.6 million multiplications. The receptive field covers 11x11 cells.

### Input

The state is encoded as 23 channels. The 12x12 grid is extended by a border of walls that represents the boundary.

| Channels | Content |
| --- | --- |
| 1 | Shelves and border |
| 1 | Robot |
| 16 | 4 forklifts x 4 headings |
| 5 | Robot action, one channel per action |

### Output

| Output | Classes | Meaning |
| --- | --- | --- |
| Robot | 144 | Next cell |
| Each forklift | 576 | Next cell (144) x next heading (4) |

Each output is a softmax over all classes. Every object is therefore assigned to exactly one position in each sampled future.

## 4.3 Design rationale

| Decision | Rationale |
| --- | --- |
| Fully convolutional network | Movement depends on nearby cells. Learned patterns apply to every position and to unseen layouts |
| Heading included in the state | The heading determines the next position of a forklift |
| Prediction of positions instead of images | Results are discrete and directly measurable |
| Repeated one-step prediction | A single model supports different horizons |
| Compact network | Suitable for CPU inference, with accuracy close to the estimated upper limit |

## 4.4 Ensemble

The networks `model_0` to `model_4` share the same architecture and training data. They differ in their initial weights and in the order of the training examples.

The ensemble has two functions:

1. **Generation of futures.** Each network generates 4 of the 20 futures.
2. **Uncertainty estimation.** Differences between the networks indicate situations that are not well covered by the training data.

## 4.5 Generation of futures

```mermaid
flowchart LR
    S["Current state"] --> P["Predict<br/>probabilities"]
    P --> D["Sample<br/>one outcome"]
    D --> N["Predicted state"]
    N -->|"repeated for each step"| P
    N --> F["Future"]
```

- Outcomes are sampled from the predicted distribution. Averaging different outcomes could produce positions that cannot occur.
- Corresponding futures of all plans use the same random numbers, which makes the plans directly comparable.
- Identical situations are calculated only once. This reduces the decision time by about half without affecting the results.

**Collision risk** is the share of the 20 futures that contain a collision. Its resolution is 5%.

## 4.6 Uncertainty and surprise

The application reports three complementary signals:

| Signal | Meaning | Calculation | Display |
| --- | --- | --- | --- |
| Spread of futures | Randomness of the environment | Share of futures per cell | Heatmap |
| Model disagreement | Uncertainty of the model | Difference between the five networks | Bar chart by step |
| Surprise | Deviation of the outcome from the prediction | Probability assigned to the actual outcome | Surprise indicator |

**Model disagreement** is the entropy of the mean prediction minus the mean entropy of the five predictions, divided by ln(5). It is calculated on four futures per plan and averaged over the robot and all forklifts. A value of 0 indicates full agreement.

**Surprise** is the mean of -ln(p) over all forklifts, where p is the ensemble probability of the actual next cell and heading. The alarm compares the average of the last five moves with a threshold of 0.958, which corresponds to the 95th percentile of regular test runs.

> Low disagreement does not guarantee a correct prediction. If the environment differs from the training data, all networks may agree on an incorrect prediction. The surprise indicator detects this case.

## 4.7 Inference

| Aspect | Description |
| --- | --- |
| Format | One ONNX file per network |
| Verification | Maximum output difference of 0.0003 compared with the PyTorch networks |
| Execution | ONNX Runtime on the CPU with up to two threads |
| Decision time | About 0.10 seconds on average, measured on two CPU cores |

## 4.8 Implementation

| Topic | File |
| --- | --- |
| State encoding | `ml/encoding.py` (released as `world_model/encoding.py`) |
| Network and loss | `ml/model.py` |
| Futures, risk, uncertainty and surprise | `ml/world_model_onnx.py` (released as `world_model/world_model.py`) |
