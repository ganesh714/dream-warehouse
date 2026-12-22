# 8. Requirement status (BRAG)

[Back to all documents](../README.md#documentation)

BRAG is a simple status scale:

| Status | Meaning |
| --- | --- |
| 🔵 **Blue** | Complete and tested |
| 🟢 **Green** | On track, no problems expected |
| 🟠 **Amber** | Works, but with a known gap |
| 🔴 **Red** | Missing or blocked |

## Problem Statement 9

| # | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| 01 | One tightly scoped environment | 🔵 | 12x12 grid, 5 actions, up to 4 forklifts |
| 02 | Learned model that predicts next states | 🔵 | Five trained networks, [Model architecture](04-model-architecture.md) |
| 03 | Simulator that makes training and test data | 🔵 | `sim/warehouse.py`, `ml/generate_data.py` |
| 04 | Judges change state or actions and compare | 🔵 | Floor tools in Autopilot, plans in What if? |
| 05 | Quality, uncertainty, failures, limitations | 🔵 | Results page, heatmap, disagreement bars, surprise meter |
| 06 | Held-out tests, error over the horizon | 🔵 | 500 unseen warehouses, steps 1 to 10 |
| 07 | Comparison with a simple baseline | 🔵 | No change and straight line |
| 08 | Compare two action sequences from one state | 🔵 | What if? page |
| 09 | Documented and repeatable training | 🔵 | [Model building](05-model-building.md), fixed seeds |

## Guidelines for all teams

| # | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| 01 | Working application, responsive interface, backend | 🔵 | Tested at 1366x768 and 390 pixels wide |
| 01 | Persistent storage when needed | 🔵 | Not needed. No user data is stored |
| 02 | Live public URL | 🔴 | ADD_LIVE_URL_HERE, then change to 🔵 |
| 02 | Local run instructions | 🔵 | [Setup and deployment](10-setup-and-deployment.md) |
| 03 | Genuine implementation, nothing hardcoded | 🔵 | Every prediction is calculated live by the networks |
| 04 | Clear controls and at least 3 scenarios | 🔵 | Clear path, Busy crossing, Erratic |
| 05 | Metrics, assumptions, limitations, data source | 🔵 | Results page and [Evaluation](06-evaluation-and-results.md) |
| 06 | URL, repository, setup, architecture, sample data, explanation | 🟠 | Everything except the live URL |

## Known gaps

| Topic | Status | Comment |
| --- | --- | --- |
| Collisions still happen | 🟠 | 6.5% of runs. Shown openly |
| Changes in forklift behaviour | 🟠 | Detected by the surprise meter, but the model does not adapt |
| Runs are lost when the server restarts | 🟠 | Fine for a demo. Press Reset to start again |
| Speed on a free host | 🟠 | Depends on the processor share. Measure it after deployment |
