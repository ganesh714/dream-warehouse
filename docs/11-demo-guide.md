# 11. Demo guide and questions

[Back to all documents](../README.md#documentation)

## 11.1 Before the demo

- [ ] Open the live page a few minutes early
- [ ] Have the app running on a laptop as a backup
- [ ] Set the browser zoom so that both floors are visible

## 11.2 Demo script (about 3 minutes)

| Time | Do | Say |
| --- | --- | --- |
| 0:00 | Show Autopilot | "Most robots react. Ours imagines what could happen before it moves. The dark floor is imagination, the light floor is reality." |
| 0:20 | Busy crossing, press **Step** 7 times | "For every option, five small networks imagine 20 futures. Here you see where forklifts may go." |
| 0:50 | Open **What if?**, Plan A: Right, Down, Right. Plan B: Wait, Down, Right, Right | "The AI gives Plan A a 95% risk and Plan B 10%. Now let us see what really happens." |
| 1:15 | **Compare plans** | "Plan A is hit. Plan B is safe. Both had the same forklifts and the same luck." |
| 1:35 | Back to Autopilot, let the judge change something | "Please block a cell or add a forklift. Nothing is prepared in advance." |
| 2:05 | **Erratic**, press **Play** | "Now forklifts behave differently from training. The AI was not told. Its predictions fail, and the surprise meter notices." |
| 2:35 | Open **Results** | "On 500 warehouses it never saw, it is close to the best possible score. In 200 runs, collisions fell from 30% to 6.5%." |

## 11.3 Likely questions

**Is this real AI or just rules?**
The prediction is learned. Five neural networks were trained on 339,079 recorded examples and never saw the movement rules. The planner that uses the predictions is a simple scoring rule, on purpose, so every decision can be explained.

**Did you use a ready-made model or an LLM?**
No. We designed a small convolutional network and trained it from scratch.

**Where does the data come from?**
From our own simulator: 4,000 random warehouses with 5 runs each. The seeds are fixed, so anyone can make the same data again.

**How do you know it did not memorise the warehouses?**
We tested on 500 other warehouses. The program checks that no layout is in both groups.

**Why is accuracy only 80%?**
Forklifts turn at random. Even the simulator itself, used as a predictor, reaches only about 80.5% one step ahead.

**Why does the robot still crash sometimes?**
Some turns cannot be predicted, and sometimes every option has some risk. The model reduces collisions, it does not remove them.

**Why five models?**
They create the futures together, and their disagreement shows when the AI is unsure.

**What is the difference between disagreement and surprise?**
Disagreement comes before the move: "I am not sure." Surprise comes after it: "I did not expect that."

**Why not use the simulator to predict?**
In a real warehouse nobody has a perfect simulator. A model that learns from recorded movements could still be trained there.

**Why a B200 for such a small model?**
Our college made it available. The model does not need it, and the live app runs on a CPU.

**Would it work in a real warehouse?**
Not as it is. It would need real recorded movements, a finer map and safety systems. The method would stay the same: record, learn, imagine, decide.

**What does the counterfactual test prove?**
Both plans start from the same moment with the same random events. So the difference in the result comes from the robot's choices.

**Are the three scenarios hand-picked?**
Yes, because they show each behaviour clearly. That is why we also report 200 random runs.
