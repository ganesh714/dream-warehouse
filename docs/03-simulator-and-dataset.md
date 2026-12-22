# 3. Simulator and dataset

[Back to all documents](../README.md#documentation)

We made our own dataset by recording our simulator. No outside data was used, and nothing was labelled by hand.

## 3.1 The warehouse

| Item | Value |
| --- | --- |
| Floor | 12x12 cells |
| Shelves | 6 to 10 blocks of 2 to 4 cells, plus 0 to 3 single cells |
| Robot | One, controlled by five actions |
| Forklifts | 0 to 4, each with a position and a heading |
| Guarantee | Every free cell can be reached from every other one |

Positions are `[row, column]`, and `[0, 0]` is the top left.

## 3.2 What happens in each step

1. **The robot moves.** A shelf or the edge of the floor blocks it.
2. **Forklifts move one at a time**, in the order of their numbers.
3. **A forklift turns** if a shelf or edge blocks its way, or by chance (10% of the time). The new heading is chosen at random from the open directions.
4. **It drives one cell**, unless another forklift is there.
5. **If the robot is straight ahead, it stops** half of the time.
6. **A collision** happens when the robot and a forklift end on the same cell, or swap cells.

Two things make this hard to predict: random turns and random stops. The robot also changes what forklifts do, so its choices really matter.

## 3.3 How the data was recorded

```mermaid
flowchart LR
    A["Layout seed"] --> B["Build a warehouse"]
    B --> C["5 runs"]
    C --> D["Up to 20 steps each"]
    D --> E["Save before, action, after"]
    E --> F["End the run after a collision"]
```

- **Forklifts:** 0 to 4 per run, chosen at random.
- **Robot actions:** half of the time it repeats the last action, otherwise it picks one at random. The model must also learn what happens after bad moves.
- **Close meetings:** in about half of the runs with forklifts, the robot starts within 3 steps of one. Otherwise collisions would be very rare in the data.

## 3.4 Size and split

The split is **by warehouse**, not by step. No layout appears in both training and testing, and the generator checks this.

| Split | Layout seeds | Warehouses | Examples | Use |
| --- | --- | --- | --- | --- |
| Training | 0 to 3999 | 4,000 | 339,079 | Learning |
| Validation | 4000 to 4499 | 500 | 42,388 | Choosing the best epoch |
| Test | 5000 to 5499 | 500 | 42,266 | Held out |
| Demo | 9000 and up | 3 used | | The app's scenarios |

The published scores use 500 separate 10-step runs in the test warehouses. See [Evaluation](06-evaluation-and-results.md).

Each warehouse gives up to 100 examples (5 runs x 20 steps), and about 85 on average, because runs end at a collision.

## 3.5 What the training data looks like

| Fact | Value |
| --- | --- |
| Shelf cells per warehouse | 21 on average (9 to 37) |
| Examples with 0 / 1 / 2 / 3 / 4 forklifts | 23% / 21% / 20% / 18% / 17% |
| Share of each action | 20% each |
| Forklift movements recorded | 629,173 |
| Forklift changed its heading | 25% |
| Forklift changed its heading with a free way ahead | 10%, as set in the simulator |
| Forklift stood still | 6% |
| Steps with a collision | 5,231 (1.5%) |

## 3.6 Structure of the files

Each split is one compressed NumPy file with three arrays:

| Array | Shape (training) | Contents |
| --- | --- | --- |
| `rows` | 339,079 x 19 | One example per row |
| `walls` | 4,000 x 14 x 14 | Map of each warehouse with a border. 1 = shelf or edge |
| `layout` | 339,079 | Which map each row belongs to |

**The 19 columns of one row**, with a real example (row 513):

| Columns | Meaning | Values | In words |
| --- | --- | --- | --- |
| 1 | Robot now | 54 | Row 4, column 6 |
| 2 to 5 | Forklifts now | 18, 113, -1, -1 | [1, 6] and [9, 5] |
| 6 to 9 | Headings now | 0, 2, 0, 0 | Up, left |
| 10 | **Action** | 1 | Down |
| 11 | Robot next | 66 | Row 5, column 6 |
| 12 to 15 | Forklifts next | 17, 112, -1, -1 | [1, 5] and [9, 4] |
| 16 to 19 | Headings next | 2, 2, 0, 0 | Left, left |

Columns 1 to 10 are the question. Columns 11 to 19 are the answer. Here, forklift 0 was facing up and turned left.

- **Cell number** = row x 12 + column. `-1` means there is no forklift.
- **Headings:** 0 up, 1 down, 2 left, 3 right.
- **Actions:** the same, plus 4 for wait.

## 3.7 Make the same data again

```bash
python -m ml.generate_data
```

All seeds are fixed, so the result is identical every time. The files are not in the repository because this command recreates them.
