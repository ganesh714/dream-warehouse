# 9. API reference

[Back to all documents](../README.md#documentation)

All requests and answers use JSON. While the server runs, FastAPI also offers an interactive page at `/docs`.

## Basics

| Item | Values |
| --- | --- |
| Position | `[row, column]`, from 0 to 11, `[0, 0]` is the top left |
| Action | `0` up, `1` down, `2` left, `3` right, `4` wait |
| Heading | `"up"`, `"down"`, `"left"`, `"right"` |
| Status | `running`, `goal`, `collision`, `timeout` |

**A state**

```json
{
  "shelves": [[2, 3], [2, 4]],
  "robot": [11, 0],
  "goal": [0, 11],
  "forklifts": [{"id": 0, "pos": [5, 4], "heading": "right"}]
}
```

## Endpoints

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Status and model version |
| `GET /scenarios` | The three scenarios |
| `GET /metrics` | All test scores |
| `POST /reset` | Start a run |
| `POST /step` | Imagine, decide and play one move |
| `POST /conflict` | Edit the floor |
| `POST /counterfactual` | Compare one or two plans |

### POST /reset

Send a scenario name (`clear_path`, `busy_crossing`, `erratic`) or your own `state`.

| Field | Needed | Default |
| --- | --- | --- |
| `scenario` or `state` | No | `clear_path` |
| `seed` | No | `1` |
| `turn_rate` | No | From the scenario, otherwise `0.10` |

```json
{"scenario": "busy_crossing"}
```

Answer: `session_id`, `state`, `t` and `model_version`.

### POST /step

```json
{"session_id": "ab12cd34ef56"}
```

| Field in the answer | Meaning |
| --- | --- |
| `t` | Moves played so far |
| `candidates` | Every option with `actions`, `steps_to_goal`, `collision_risk` and `score` |
| `chosen` | Position of the chosen option in that list |
| `imagined` | The chosen plan with its 20 futures |
| `predicted_next` | Most common predicted position after this move |
| `actual` | Real `state`, `collision` and `reached_goal` |
| `surprise` | How unlikely the real result was |
| `status` | Status after the move |

### POST /conflict

| `type` | Also send | Effect |
| --- | --- | --- |
| `block` | `pos` | Adds a shelf |
| `unblock` | `pos` | Removes a shelf |
| `add_forklift` | `pos`, `heading` | Adds a forklift, up to 4 |
| `turn_forklift` | `id`, `heading` | Changes its heading |

```json
{"session_id": "ab12cd34ef56", "type": "block", "pos": [4, 7]}
```

Answer: the new `state`.

### POST /counterfactual

One or two plans with 1 to 10 actions each.

```json
{"session_id": "ab12cd34ef56", "plans": [[3, 1, 3], [4, 1, 3, 3]]}
```

Answer: `predicted` (futures and risk for each plan) and `actual` (the real run of each plan). The session does not change.

**One future or real run**

| Field | Meaning |
| --- | --- |
| `robot` | Position after each action |
| `forklifts` | The same for each forklift, by id |
| `collision_step` | Index of the first collision, starting at 0, or `null` |
| `goal_step` | Index when the goal was reached, or `null` |

Each predicted plan also has `uncertainty`: the model disagreement for each step, from 0 to 1.

## Errors

| Code | When |
| --- | --- |
| `400` | The request makes no sense, for example a cell that is in use, or a finished run |
| `404` | The session does not exist, for example after a server restart |
| `422` | A field is missing or has the wrong type |

```json
{"detail": "Cannot block cell: goal can no longer be reached"}
```
