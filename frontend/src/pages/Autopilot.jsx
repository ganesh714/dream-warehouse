import React, { useEffect, useState } from "react";
import { sendConflict } from "../api";
import { ACTIONS, percent } from "../actions";
import GridCanvas, { findMismatches } from "../components/GridCanvas";
import MovePanel from "../components/MovePanel";
import SurpriseMeter from "../components/SurpriseMeter";

const NEXT_HEADING = { up: "right", right: "down", down: "left", left: "up" };

const SCENARIO_LABELS = {
  clear_path: "Clear path",
  busy_crossing: "Busy crossing",
  erratic: "Erratic",
};

const TOOLS = [
  { id: "inspect", label: "View only", hint: "Choose a tool, then click the floor." },
  { id: "block", label: "Block cell", hint: "Click an empty cell to block it, or a shelf to remove it." },
  { id: "add_forklift", label: "Add forklift", hint: "Choose a heading, then click an empty cell." },
  { id: "turn_forklift", label: "Turn forklift", hint: "Click a forklift to turn it 90 degrees clockwise." },
  { id: "place_start", label: "Move start", hint: "Click an empty cell. The robot starts a new run from there." },
  { id: "place_goal", label: "Move goal", hint: "Click an empty cell to put the goal there and start a new run." },
];

/** The robot's decision in words, only from data in the last step. */
function getVerdict(status, t, lastStep) {
  const candidates = lastStep?.candidates || [];
  const chosen = candidates[lastStep?.chosen];

  if (status === "goal") return { text: `Goal reached in ${t} moves`, tone: "goal" };
  if (status === "collision") {
    return {
      text: `Hit by a forklift at move ${t}`,
      detail: chosen && `${percent(chosen.collision_risk)} risk was predicted for this move.`,
      tone: "danger",
    };
  }
  if (status === "timeout") {
    return { text: "Stopped after 60 moves", detail: "The robot did not reach the goal in time." };
  }
  if (!chosen) {
    return { text: "Ready to go", detail: "Press Play to watch the robot plan each move." };
  }

  // On a tie, name an option the robot did not take.
  const riskiest = candidates.reduce((worst, cand) =>
    cand.collision_risk > worst.collision_risk ||
    (cand.collision_risk === worst.collision_risk && worst === chosen)
      ? cand
      : worst
  );
  return {
    text: `${ACTIONS[chosen.actions[0]].verdict}, ${percent(chosen.collision_risk)} risk`,
    detail:
      riskiest.collision_risk > 0
        ? `${ACTIONS[riskiest.actions[0]].gerund} had a ${percent(riskiest.collision_risk)} chance of a collision.`
        : "No option had a predicted collision.",
  };
}

export default function Autopilot({
  scenarios,
  selectedScenario,
  onSelectScenario,
  sessionId,
  state,
  t,
  status,
  lastStep,
  surpriseHistory,
  surpriseThreshold,
  isPlaying,
  busy,
  onStep,
  onTogglePlay,
  onReset,
  onNewLuck,
  onMoveMarker,
  onStateUpdated,
  onError,
}) {
  const [tool, setTool] = useState("inspect");
  const [heading, setHeading] = useState("right");
  const [futureStep, setFutureStep] = useState(1);

  const imagined = lastStep?.imagined || null;
  const maxHorizon = imagined?.futures?.[0]?.robot?.length || 1;

  useEffect(() => {
    if (futureStep > maxHorizon) {
      setFutureStep(1);
    }
  }, [maxHorizon, futureStep]);

  async function handleCellClick(row, col) {
    if (!state || isPlaying || busy) return;
    onError("");

    try {
      if (tool === "inspect") return;

      if (tool === "place_start" || tool === "place_goal") {
        const nextState = JSON.parse(JSON.stringify(state));
        if (tool === "place_start") {
          nextState.robot = [row, col];
        } else {
          nextState.goal = [row, col];
        }
        onMoveMarker(nextState);
        return;
      }

      if (tool === "block") {
        const isShelf = state.shelves.some(([r, c]) => r === row && c === col);
        const res = await sendConflict({
          session_id: sessionId,
          type: isShelf ? "unblock" : "block",
          pos: [row, col],
        });
        onStateUpdated(res.state);
        return;
      }

      if (tool === "add_forklift") {
        const res = await sendConflict({
          session_id: sessionId,
          type: "add_forklift",
          pos: [row, col],
          heading,
        });
        onStateUpdated(res.state);
        return;
      }

      if (tool === "turn_forklift") {
        const target = state.forklifts.find((f) => f.pos[0] === row && f.pos[1] === col);
        if (!target) {
          onError("Click directly on a forklift to turn it.");
          return;
        }
        const res = await sendConflict({
          session_id: sessionId,
          type: "turn_forklift",
          id: target.id,
          heading: NEXT_HEADING[target.heading],
        });
        onStateUpdated(res.state);
      }
    } catch (err) {
      onError(err.message);
    }
  }

  const mismatches = findMismatches(lastStep?.predicted_next, state);

  const uncertainty = imagined?.uncertainty || [];
  const verdict = getVerdict(status, t, lastStep);
  const hint = isPlaying
    ? "Press Pause to change the floor."
    : mismatches.length
      ? "Solid box: where it really went. Dashed box: where the model expected it."
      : TOOLS.find((item) => item.id === tool).hint;

  return (
    <div className="autopilot-root">
      <div className="switch" role="group" aria-label="Scenario">
        {scenarios.map((sc) => (
          <button
            key={sc.name}
            aria-pressed={selectedScenario === sc.name}
            onClick={() => onSelectScenario(sc.name)}
            disabled={busy}
            title={sc.description}
          >
            {SCENARIO_LABELS[sc.name] || sc.label}
          </button>
        ))}
        <button
          aria-pressed={selectedScenario === "random"}
          onClick={() => onSelectScenario("random")}
          disabled={busy}
          title="Creates a random warehouse. Click again for another one."
        >
          New warehouse
        </button>
      </div>

      <div className="run-controls">
        <span className="small">Move {t} of 60</span>
        <button
          className="btn primary"
          onClick={onTogglePlay}
          disabled={busy || (!isPlaying && status !== "running")}
        >
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button
          className="btn"
          onClick={onStep}
          disabled={isPlaying || busy || status !== "running"}
        >
          Step
        </button>
        <button
          className="btn"
          onClick={onReset}
          disabled={busy}
          title="Same floor and same forklift turns. Keeps changes made before the first move."
        >
          Reset
        </button>
        <button
          className="btn"
          onClick={onNewLuck}
          disabled={busy || !state}
          title="Same floor, but the forklifts turn at other moments."
        >
          New luck
        </button>
      </div>

      <div className="verdict" aria-live="polite">
        <h1 className={verdict.tone}>{verdict.text}</h1>
        {verdict.detail && <p className="lead">{verdict.detail}</p>}
      </div>

      <div className="autopilot">
        <div className="stage">
          <GridCanvas
            title="Imagined"
            subtitle={
              imagined
                ? `${imagined.futures.length} futures, ${futureStep} ${futureStep === 1 ? "step" : "steps"} ahead`
                : t === 0
                  ? "Waiting for the first move"
                  : "Waiting for the next move"
            }
            state={lastStep?.before || state}
            mode="imagination"
            imagined={imagined}
            futureStep={futureStep}
          >
            <div className="section-head small">
              <label htmlFor="look-ahead">Look ahead</label>
              <span>
                Step {futureStep} of {maxHorizon}
              </span>
            </div>
            <input
              id="look-ahead"
              type="range"
              min={1}
              max={maxHorizon}
              value={futureStep}
              onChange={(e) => setFutureStep(Number(e.target.value))}
              disabled={!imagined}
              style={{ "--fill": `${((futureStep - 1) / Math.max(1, maxHorizon - 1)) * 100}%` }}
            />
            <div className="section-head small">
              <span>Model disagreement by step</span>
              {uncertainty.length > 0 && (
                <span>
                  Highest {Math.max(...uncertainty).toFixed(3)}
                </span>
              )}
            </div>
            <div className="disagreement" aria-hidden="true">
              {uncertainty.map((u, idx) => (
                <span
                  key={idx}
                  className={idx + 1 === futureStep ? "selected" : ""}
                  style={{ height: `${Math.min(100, Math.max(8, (u / 0.05) * 100))}%` }}
                  title={`Step ${idx + 1}: ${u.toFixed(3)}`}
                />
              ))}
            </div>
          </GridCanvas>
          <GridCanvas
            title="Real"
            subtitle={
              !lastStep
                ? "No prediction yet"
                : mismatches.length
                  ? `${mismatches.length} not as predicted`
                  : "All as predicted"
            }
            state={state}
            mode="reality"
            predictedNext={lastStep?.predicted_next || null}
            collided={status === "collision"}
            onCellClick={handleCellClick}
          >
            <div className="tools" role="group" aria-label="Floor tools">
              {TOOLS.map((item) => (
                <button
                  key={item.id}
                  className="tool"
                  aria-pressed={tool === item.id}
                  onClick={() => setTool(item.id)}
                  disabled={isPlaying}
                >
                  {item.label}
                </button>
              ))}
              {tool === "add_forklift" && (
                <label className="heading-field small">
                  Heading
                  <select value={heading} onChange={(e) => setHeading(e.target.value)}>
                    <option value="up">Up</option>
                    <option value="down">Down</option>
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </label>
              )}
            </div>
            <p className="small">{hint}</p>
          </GridCanvas>
        </div>

        <div className="side">
          <MovePanel candidates={lastStep?.candidates || []} chosen={lastStep?.chosen ?? null} />
          <SurpriseMeter history={surpriseHistory} threshold={surpriseThreshold} />
        </div>
      </div>
    </div>
  );
}
