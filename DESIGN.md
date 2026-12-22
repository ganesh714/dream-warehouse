# Dream Warehouse: Design System

> **Project:** Dream Warehouse, IGNITE 2026, Problem Statement 9 (AI World Model)
> **Scope:** the React app in `frontend/`: Autopilot, What if? and Results
> **Reference image:** `design_reference.png` (Autopilot, Busy crossing, move 8)
> **Idea:** the dream is dark, reality is daylight. The same warehouse floor is shown twice, side by side. Left is what the AI imagines, at night. Right is what really happens, with the lights on.

A judge should understand the app within five seconds, from a projector, without an explanation. When a choice is unclear, pick the option that makes the two floors easier to read.

---

## 1. Principles

1. **The two floors are the hero.** They touch, with no gap, like one floor with the lights off on one half. Everything else stays quiet.
2. **Dark always means imagined. Light always means real.** Use this on every page, and never use dark panels for anything else.
3. **Color always means something.** Blue is the robot, amber is a forklift, green is the goal, red is danger. Never use them as decoration.
4. **Say the decision in words.** One large sentence tells people what the robot chose and why.
5. **Flat surfaces.** No gradients, glows, glass effects or shadows. Use space, thin lines and tone.

---

## 2. Color

### Page and real (light)

| Token | Hex | Use |
|---|---|---|
| `floor` | `#DDE2E0` | Page background, painted concrete |
| `panel` | `#F6F8F7` | The Real half, inputs, raised areas |
| `day-grid` | `#E8ECEA` | Canvas floor in Real |
| `day-line` | `#D3DAD7` | Canvas grid lines in Real |
| `line` | `#B9C2C0` | Dividers and quiet borders |
| `track` | `#C9D0CE` | Empty part of bars and meters |
| `ink` | `#14233B` | Main text, strong borders, selected controls |
| `ink-soft` | `#4A5A6B` | Supporting text, normal bars |

### Imagined (dark)

| Token | Hex | Use |
|---|---|---|
| `night` | `#14233B` | The Imagined half |
| `night-grid` | `#1B2D4A` | Canvas floor in Imagined |
| `night-line` | `#263B5C` | Canvas grid lines in Imagined |
| `night-text` | `#FFFFFF` | Headings and values |
| `night-soft` | `#A9B9CF` | Supporting text |

### Objects and meaning

| Meaning | On light | On dark | Use |
|---|---|---|---|
| Robot | `#0A5FB8` | `#6FB2FF` | Robot, its path, main button |
| Robot, hover | `#084B93` | | Main button hover |
| Forklift | `#F2A900` | `#F2A900` | Forklifts, heatmap, look-ahead slider |
| Forklift path | `#9A6700` | `#FFC94A` | Lines and amber-colored text |
| Goal | `#1B7A43` | `#5FD08C` | Goal cell, success text |
| Danger | `#BF2419` | `#FF8A7A` | Collision, mismatch, alarm, risk of 50% or more |
| Shelf | `#71808B` | `#56739F` | Shelf fill |
| Shelf detail | `#97A5AE` | `#7A95BE` | Two thin lines across each shelf |

**Rules**
- Text on amber is always `ink`, never white, except heatmap labels (section 6).
- Body text needs a contrast of at least 4.5:1. The listed text pairs meet this on their named backgrounds.
- Never use color alone. Pair it with a word, number, shape or line style.

```css
:root {
  --floor: #DDE2E0;  --panel: #F6F8F7;  --day-grid: #E8ECEA;  --day-line: #D3DAD7;
  --line: #B9C2C0;   --track: #C9D0CE;  --ink: #14233B;       --ink-soft: #4A5A6B;
  --night: #14233B;  --night-grid: #1B2D4A; --night-line: #263B5C;
  --night-text: #FFFFFF; --night-soft: #A9B9CF;
  --robot: #0A5FB8;  --robot-hover: #084B93; --robot-night: #6FB2FF;
  --fork: #F2A900;   --fork-path: #9A6700;   --fork-path-night: #FFC94A;
  --goal: #1B7A43;   --goal-night: #5FD08C;
  --danger: #BF2419; --danger-night: #FF8A7A;
  --shelf: #71808B;  --shelf-detail: #97A5AE;
  --shelf-night: #56739F; --shelf-detail-night: #7A95BE;
}
```

---

## 3. Typography

One family in two widths, close to road and warehouse signs: **Barlow Semi Condensed** for headings and labels on the floor, **Barlow** for everything else. Install both from npm, so the app doesn't need the internet to load fonts:

```bash
npm install @fontsource/barlow @fontsource/barlow-semi-condensed
```

Import only weights 400, 500 and 600 of Barlow, and 600 of Barlow Semi Condensed.

| Token | Font | Size / line height | Weight | Use |
|---|---|---|---|---|
| `verdict` | Semi Condensed | 40 / 44 px (phone 30 / 34) | 600 | The decision sentence |
| `page-title` | Semi Condensed | 32 / 36 px (phone 26 / 30) | 600 | What if? and Results titles |
| `brand` | Semi Condensed | 24 / 28 px | 600 | App name |
| `heading` | Semi Condensed | 20 / 24 px | 600 | Floor and section headings |
| `lead` | Barlow | 18 / 26 px | 400 | Sentence beside the verdict |
| `body` | Barlow | 16 / 24 px | 400 | Normal text |
| `control` | Barlow | 16 / 24 px | 500 | Buttons and tabs |
| `small` | Barlow | 14 / 20 px | 400 | Supporting text, never smaller |
| `floor-label` | Semi Condensed | 13-14 px | 600 | Text drawn on the canvas |

- Use `font-variant-numeric: tabular-nums` for all changing numbers.
- Use sentence case everywhere. No all-caps labels.
- Before drawing on the canvas, wait for `document.fonts.ready`.

---

## 4. Layout and spacing

Spacing steps: `4, 8, 12, 16, 24, 32, 48 px`. Maximum page width `1360px`, side margin `24px` (phone `16px`). All text is left-aligned.

### Autopilot, desktop (1024px and wider)

```
Dream Warehouse   Autopilot  What if?  Results        5 trained models
[Clear path | Busy crossing | Erratic]     Move 8 of 60  [Play][Step][Reset]
Wait, 10% risk   Moving right had a 95% chance of a collision.
+----------------------------+----------------------------+  Options for this move
| Imagined          (night)  | Real                (day)  |  Up      ###-------  25%
|                            |                            |  Right   #########-  95%
|          floor             |          floor             |  Wait    #---------  10%
|                            |                            |
| Look ahead   ---o--------  | [View only][Block cell]... |  Surprise
| Model disagreement by step | Choose a tool, then click  |  0.73     #####|-----
+----------------------------+----------------------------+
```

- Main area: `minmax(0, 1fr) 320px`, gap `24px`.
- The stage is two equal halves with **no gap**, 4px corners on the outside only.
- At 1366x768, both floors must be fully visible without scrolling.

### Smaller screens

| Width | Change |
|---|---|
| 680 to 1023px | Side column moves below the stage |
| Under 680px | Imagined sits on top of Real, still touching. Tools are at least 44px high |

Never allow sideways page scrolling. Check at 390px.

### Shape

| Element | Radius |
|---|---|
| Stage, buttons, inputs | `4px` |
| Bars, meters, floor cells | `0` |

Side sections have no boxes. Separate them with space and a 1px `line`.

---

## 5. Components

| Component | Look |
|---|---|
| **Tabs** | Text only. The active tab is `ink` with a 4px `ink` underline |
| **Scenario switch** | One joined control with a 1px `ink` border. The selected part has an `ink` fill and white text |
| **Main button** (Play / Pause) | `robot` fill, white text, 44px high |
| **Other buttons** | Transparent, 1px `ink` border, 44px high |
| **Tool buttons** | 1px `line` border, 14px text. The selected one has a 2px `ink` border |
| **Disabled** | 45% opacity, `not-allowed` cursor |
| **Keyboard focus** | 3px outline, 2px offset: `robot` on light, `fork` on dark |

### Verdict

Build it only from data that already exists in the last `/step` answer.

| Moment | Large text | Beside it |
|---|---|---|
| Before the first move | Ready to go | Press Play to watch the robot plan each move. |
| Running | `{Chosen move}, {risk}% risk` | `{Riskiest option} had a {risk}% chance of a collision.` |
| Running, no option has any risk | `{Chosen move}, 0% risk` | No option had a predicted collision. |
| Goal | Goal reached in `{t}` moves | Leave empty |
| Collision | Hit by a forklift at move `{t}` | `{risk}% risk was predicted for this move.` |
| Timeout | Stopped after 60 moves | The robot did not reach the goal in time. |

Move names: Move up, Move down, Move left, Move right, Wait. In the second sentence: Moving up, Moving down, Moving left, Moving right, Waiting. Collision text uses `danger`, goal text uses `goal`. Use `aria-live="polite"`.

### Options for this move

One row per option in the original order: name, risk bar, percentage. Below it, in `small`: `12 steps to goal, score 14.5`. The chosen row is bold and starts with "Chosen." Bars are `ink-soft`, or `danger` from 50% risk.

### Surprise

- Big value on the left, `Alarm at 0.96` on the right, using the real threshold.
- 20px high bar with a vertical `danger` line exactly at the threshold. The scale runs from 0 to twice the threshold.
- The bar is `ink`, or `danger` when the alarm is on.
- Keep the current logic: the alarm needs 5 moves. Until then, show `Warming up, 3 of 5 moves`.
- Normal: `Average of the last 5 moves. Reality matches the model.`
- Alarm: `Reality no longer matches what the model learned.`

### Model disagreement

8 bars, 32px high, `robot-night`, full height = 0.05. Keep the highest value visible as text. The selected step is `fork`.

### Messages

- **Error:** `panel` background with a 4px `danger` bar on the left. Say what went wrong and what to do.
- **Stand-in model banner:** keep it. `danger` background, white text: `Stand-in model, not AI`.

---

## 6. Warehouse floor (canvas)

Both floors use the same drawing code with two color sets, light and dark. Keep the 12x12 grid and the current click behavior.

Draw in this order:

| Layer | Imagined (dark) | Real (light) |
|---|---|---|
| 1. Floor and grid | `night-grid`, `night-line` | `day-grid`, `day-line` |
| 2. Heatmap | Amber, opacity `0.12 + 0.70 x chance` | None |
| 3. Shelves | Full cell, `shelf-night`, two detail lines | Full cell, `shelf`, two detail lines |
| 4. Goal | 4px outlined square, word "Goal" | Same, light colors |
| 5. Paths | Every future as a thin, faint line | Autopilot: none. What if?: the paths really taken, robot solid and forklifts dashed |
| 6. Forklifts | Start position, 40% opacity, no number | Solid, 1.5px `ink` outline, number in `ink` |
| 7. Robot | Start position at 55%, dashed ring at the selected step | Solid circle with a white center |
| 8. Labels | Chance from 10% up, at the bottom of the cell | None |
| 9. Mismatch | None | Solid `danger` box at the real cell, dashed at the predicted cell |

- **Forklift shape:** seen from above. An amber body, a dark mast line and two forks pointing where it is heading. On the dark floor, the mast and forks are white. The shape replaces the arrow.
- **Heatmap labels:** white below 70%, `ink` from 70%.
- **Paths on Real:** only What if? draws them, because they show what each plan did. The robot path is a 3px solid `robot` line and forklift paths are 2px dashed `fork-path` lines. They stop at the collision or the goal.
- **Collision:** the robot turns `danger` with a white X.
- The Real heading shows `All as predicted` or `2 not as predicted`.
- The Imagined heading shows `20 futures, 2 steps ahead`.
- Draw at device pixel ratio, so it stays sharp on a projector.

---

## 7. Other pages

### What if? (counterfactual)

- Title: `What if the robot moved differently?`
- Lead: `Try two plans from the same moment. Both face the same forklifts and the same luck.`
- Two plan editors side by side. Each action is a removable chip with its name and arrow.
- Main button: `Compare plans`
- Each plan's result is one stage: Imagined on the left, Real on the right.
- Verdict above each: `Plan A: 95% risk, hit at step 1` or `Plan B: 10% risk, no collision`.
- Mention the word "counterfactual" once in the text, because the problem statement uses it.

### Results

- Title: `How good are the predictions?`
- Lead: `Tested on {n} warehouse layouts the model never saw in training.` Use the number from `metrics.json`.
- Accuracy and error charts first, then failure cases with a `Replay` button, then limitations, then training details.
- Never hide the limitations or failure cases. Judges look for them.

| Line | Color | Style |
|---|---|---|
| World model | `robot` | 4px solid |
| Best possible | `ink` | 2px dashed |
| Straight line | `fork-path` | 2px solid |
| No change | `ink-soft` | 2px dotted |

Label lines directly at their end where they fit, and always keep a legend. Every number must come from `metrics.json`.

---

## 8. Motion

| What | Time | Notes |
|---|---|---|
| Robot and forklifts move to the next cell | `180ms ease-out` | Real floor only, must finish before the next move |
| Risk bars and surprise bar | `180ms ease-out` | Width only |
| Button hover | `120ms` | Color only |

No page-load animations, floating effects or card lifts. With `prefers-reduced-motion`, everything changes instantly.

---

## 9. Words

| Use | Not |
|---|---|
| Imagined / Real | Imagination (World Model) / Reality (Simulator) |
| What if? | Counterfactual (as the tab name) |
| Results | Metrics |
| Options for this move | Planner Moves |
| Model disagreement | Model Uncertainty |
| Block cell | Block / Unblock |
| Move start / Move goal | Place Start / Place Goal |
| View only | Inspect |

Write short, plain sentences. Never write that the AI is certain or that it prevents every collision.
