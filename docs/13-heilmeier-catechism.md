# 13. Project assessment: Heilmeier Catechism

[Documentation index](../README.md#documentation)

The [Heilmeier Catechism](https://www.darpa.mil/about/heilmeier-catechism) is a set of questions used by DARPA to assess proposed research programmes. This document applies it to Dream Warehouse.

## 13.1 What are you trying to do?

Help a warehouse robot think ahead. Before it moves, it considers what the vehicles around it might do next and selects a safer option. It also recognises when its expectations no longer match reality.

## 13.2 How is it done today, and what are the limits?

| Current approach | Limitation |
| --- | --- |
| Robots operate in areas closed to people [1] | Requires dedicated space and does not cover shared floors |
| Robots follow the shortest path and resolve conflicts locally when they occur [1] | Widely used and fast, but without a guarantee that every robot reaches its destination |

Shared floors remain difficult because the movement of people and vehicles can disturb the plan of the robot [1].

## 13.3 What is new, and why should it succeed?

The individual methods are established. The contribution is their combination into a system in which every prediction can be checked.

| Element | Why it matters | Foundation |
| --- | --- | --- |
| Learning a model of the environment and planning with it | A robot can evaluate an action before the consequences are real | World models [2] |
| Several networks with sampled futures | One prediction hides risk. Several futures reveal it | Probabilistic ensembles with trajectory sampling [3] |
| Disagreement between networks | A system should indicate when it is unsure | Deep ensembles [4] |
| Comparison of alternatives under identical conditions | A decision can be justified and reviewed afterwards | Counterfactual analysis in this project |
| Detection of unexpected behaviour | A model that fails unnoticed is a safety risk | Surprise indicator in this project |

## 13.4 Who cares, and what difference does it make?

| Group | Benefit |
| --- | --- |
| Warehouse operators | Fewer collisions and interruptions on shared floors |
| Robot developers | Decisions can be tested and explained before deployment |
| Safety managers | A warning when vehicles behave differently than expected |
| Workers | Robots that anticipate instead of reacting late |

**Relevance**

- In the United States, 84 work-related deaths involving forklifts were recorded in 2024, and 25,110 cases with days away from work, restriction or transfer in 2023 and 2024 [5].
- 117,500 professional service robots for transportation and logistics were sold worldwide in 2025, an increase of 21% [6].

More robots are entering environments in which vehicles are already a recognised hazard. These figures describe the context. They do not measure accidents that this project has prevented.

**Result in simulation:** collisions occurred in 6.5% of 200 runs with the world model, compared with 30% without prediction and 14% with a simple straight-line prediction.

## 13.5 What are the risks?

| Risk | Current status | Mitigation |
| --- | --- | --- |
| Simulation differs from reality | Not validated with real data | Training with recorded movements from a warehouse |
| Forklift behaviour changes | Accuracy falls from 80% to 37% at a six-fold turn rate | Surprise indicator. Adaptation is future work |
| Users rely on the system too much | 6.5% of runs still end in a collision | Risk, uncertainty and failure cases are displayed. Certified safety systems remain necessary |

## 13.6 How much will it cost?

| Item | Cost driver |
| --- | --- |
| Prototype | Open-source software and existing training hardware |
| Operation | One small CPU server. No specialised hardware is needed for inference |
| Next stage | Collection of movement data in a real warehouse. Not yet estimated |

## 13.7 How long will it take?

The prototype was developed during a 25-hour hackathon. The next stages are defined by the criteria below. Their duration depends on access to a warehouse and its data.

## 13.8 What are the mid-term and final exams?

| Stage | Success criterion | Status |
| --- | --- | --- |
| Prediction | Better than simple baselines on unseen layouts | Passed at all 10 horizons |
| Decision | Fewer collisions than planning without prediction | Passed in simulation, 6.5% compared with 30% |
| Self-assessment | Alarm when behaviour changes, few alarms otherwise | Passed in simulation, 99% compared with 5% |
| Mid-term | Better than the baselines on recorded real movements | Open |
| Final | Fewer conflicts in a supervised pilot than the existing system | Open |

## 13.9 Consequences for the project

| Assessment | Decision |
| --- | --- |
| Manual route drawing did not show a benefit | Removed. The robot plans autonomously |
| A single accuracy value does not show usefulness | Collision rate compared between three planners |
| Confidence without a warning is a risk | Surprise indicator and failure cases retained as central elements |
| A larger model would add little | Rejected, because accuracy is close to the estimated upper limit |

## References

1. M. Čáp, J. Gregoire, E. Frazzoli. *Provably Safe and Deadlock-Free Execution of Multi-Robot Plans under Delaying Disturbances.* 2016. [arXiv:1603.08582](https://arxiv.org/abs/1603.08582)
2. D. Ha, J. Schmidhuber. *World Models.* 2018. [arXiv:1803.10122](https://arxiv.org/abs/1803.10122)
3. K. Chua, R. Calandra, R. McAllister, S. Levine. *Deep Reinforcement Learning in a Handful of Trials using Probabilistic Dynamics Models.* NeurIPS 2018. [arXiv:1805.12114](https://arxiv.org/abs/1805.12114)
4. B. Lakshminarayanan, A. Pritzel, C. Blundell. *Simple and Scalable Predictive Uncertainty Estimation using Deep Ensembles.* 2017. [arXiv:1612.01474](https://arxiv.org/abs/1612.01474)
5. National Safety Council. *Injury Facts: Forklifts.* Based on data of the U.S. Bureau of Labor Statistics. [injuryfacts.nsc.org](https://injuryfacts.nsc.org/work/safety-topics/forklifts/)
6. International Federation of Robotics. *World Robotics 2026, Service Robots.* Press release, 30 September 2026. [ifr.org](https://ifr.org/ifr-press-releases/news/global-sales-of-professional-service-robots-surge-24-percent)
