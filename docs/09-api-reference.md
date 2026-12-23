# 9. API reference

[Documentation index](../README.md#documentation)

All requests and responses use JSON. An interactive API description is available at `/docs` on the running service.

## Data formats

| Item | Values |
| --- | --- |
| Position | `[row, column]`, from 0 to 11, `[0, 0]` is the top left |
| Action | `0` up, `1` down, `2` left, `3` right, `4` wait |
| Heading | `"up"`, `"down"`, `"left"`, `"right"` |
| Status | `running`, `goal`, `collision`, `timeout` |

**Environment state**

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
| `GET /scenarios` | Reference scenarios |
| `GET /metrics` | Evaluation results |
| `POST /reset` | Create a session |
| `POST /step` | Predict, select and execute one move |
| `POST /conflict` | Change the environment |
| `POST /counterfactual` | Evaluate one or two plans |

### POST /reset

Creates a session from a reference scenario (`clear_path`, `busy_crossing`, `erratic`) or a custom `state`.

| Field | Required | Default |
| --- | --- | --- |
| `scenario` or `state` | No | `clear_path` |
| `seed` | No | `1` |
| `new_layout` | No | `false`. If `true`, the scenario uses a new random warehouse |
| `turn_rate` | No | From the scenario, otherwise `0.10` |

```json
{"scenario": "busy_crossing"}
```

Response: `session_id`, `state`, `t`, `seed`, `turn_rate` and `model_version`. A run is repeated exactly by sending the same `state`, `seed` and `turn_rate`.

### POST /step

```json
{"session_id": "ab12cd34ef56"}
```

| Response field | Description |
| --- | --- |
| `t` | Number of executed moves |
| `candidates` | All evaluated plans with `actions`, `steps_to_goal`, `collision_risk` and `score` |
| `chosen` | Index of the selected plan |
| `imagined` | Selected plan with its 20 predicted futures |
| `predicted_next` | Most frequent predicted positions after the move |
| `actual` | Actual `state`, `collision` and `reached_goal` |
| `surprise` | Surprise value of the actual outcome |
| `status` | Status after the move |

### POST /conflict

| `type` | Additional fields | Effect |
| --- | --- | --- |
| `block` | `pos` | Adds a shelf |
| `unblock` | `pos` | Removes a shelf |
| `add_forklift` | `pos`, `heading` | Adds a forklift, maximum of four |
| `turn_forklift` | `id`, `heading` | Changes its heading |

```json
{"session_id": "ab12cd34ef56", "type": "block", "pos": [4, 7]}
```

Response: the updated `state`.

### POST /counterfactual

Evaluates one or two plans with 1 to 10 actions each.

```json
{"session_id": "ab12cd34ef56", "plans": [[3, 1, 3], [4, 1, 3, 3]]}
```

Response: `predicted` with futures and risk per plan, and `actual` with the simulator run per plan. The session is not modified.

**Structure of a predicted future or simulator run**

| Field | Meaning |
| --- | --- |
| `robot` | Position after each action |
| `forklifts` | Positions of each forklift after each action, by id |
| `collision_step` | Index of the first collision, starting at 0, or `null` |
| `goal_step` | Index of the step at which the goal is reached, or `null` |

Each predicted plan also contains `uncertainty`, the model disagreement per step in the range 0 to 1.

## Errors

| Status | Condition |
| --- | --- |
| `400` | Invalid operation, for example an occupied cell or a completed run |
| `404` | Unknown session, for example after a restart of the service |
| `422` | Missing field or invalid data type |

```json
{"detail": "Cannot block cell: goal can no longer be reached"}
```
