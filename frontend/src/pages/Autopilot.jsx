import React, { useEffect, useState } from "react";
import { resetSession, sendConflict } from "../api";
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
  { id: "inspect", label: "View only" },
  { id: "block", label: "Block / Unblock" },
  { id: "add_forklift", label: "Add Forklift" },
  { id: "turn_forklift", label: "Turn Forklift" },
  { id: "place_start", label: "Place Start" },
  { id: "place_goal", label: "Place Goal" },
];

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
  turnRate,
  isPlaying,
  busy,
  onStep,
  onTogglePlay,
  onReset,
  onStateUpdated,
  onSessionReplaced,
  onError,
}) {
  const [tool, setTool] = useState("block");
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
        const data = await resetSession({ state: nextState, seed: 1, turn_rate: turnRate });
        onSessionReplaced(data, "custom");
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

  return (
    <div>
      <div className="toolbar">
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
          <button className="btn" onClick={onReset} disabled={busy}>
            Reset
          </button>
        </div>
      </div>

      <div className="card controls-bar" style={{ padding: "0.65rem 0.9rem" }}>
        <div className="btn-group">
          <span className="muted" style={{ fontWeight: 600 }}>
            Edit Grid:
          </span>
          {TOOLS.map((item) => (
            <button
              key={item.id}
              className={`btn ${tool === item.id ? "active-tool" : ""}`}
              onClick={() => setTool(item.id)}
              disabled={isPlaying}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tool === "add_forklift" && (
          <div className="btn-group">
            <span className="muted">Heading:</span>
            <select
              className="select-input"
              value={heading}
              onChange={(e) => setHeading(e.target.value)}
            >
              <option value="up">up</option>
              <option value="down">down</option>
              <option value="left">left</option>
              <option value="right">right</option>
            </select>
          </div>
        )}
      </div>

      <div className="autopilot">
        <div className="stage">
          <GridCanvas
            title="Imagined"
            subtitle={
              imagined
                ? `${imagined.futures.length} futures, ${futureStep} ${futureStep === 1 ? "step" : "steps"} ahead`
                : "Waiting for the first move"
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
            />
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
          />
        </div>

        <div className="side-stack">
          <MovePanel candidates={lastStep?.candidates || []} chosen={lastStep?.chosen ?? null} />
          <SurpriseMeter history={surpriseHistory} threshold={surpriseThreshold} />
        </div>
      </div>
    </div>
  );
}
