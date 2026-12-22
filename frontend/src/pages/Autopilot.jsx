import React, { useEffect, useState } from "react";
import { resetSession, sendConflict } from "../api";
import GridCanvas from "../components/GridCanvas";
import MovePanel from "../components/MovePanel";
import SurpriseMeter from "../components/SurpriseMeter";

const NEXT_HEADING = { up: "right", right: "down", down: "left", left: "up" };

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

  // Compute human-readable mismatch summary
  const mismatches = [];
  if (lastStep?.predicted_next && state) {
    const pr = lastStep.predicted_next.robot;
    if (pr && (pr[0] !== state.robot[0] || pr[1] !== state.robot[1])) {
      mismatches.push(`Robot: predicted [${pr.join(", ")}] vs actual [${state.robot.join(", ")}]`);
    }
    for (const f of state.forklifts || []) {
      const pf = lastStep.predicted_next.forklifts?.[String(f.id)];
      if (pf && (pf[0] !== f.pos[0] || pf[1] !== f.pos[1])) {
        mismatches.push(`Forklift ${f.id}: predicted [${pf.join(", ")}] vs actual [${f.pos.join(", ")}]`);
      }
    }
  }

  const activeScenario = scenarios.find((s) => s.name === selectedScenario);

  return (
    <div>
      <div className="card controls-bar">
        <div className="btn-group">
          <span className="muted" style={{ fontWeight: 600 }}>
            Scenario:
          </span>
          {scenarios.map((sc) => (
            <button
              key={sc.name}
              className={`btn ${selectedScenario === sc.name ? "primary" : ""}`}
              onClick={() => onSelectScenario(sc.name)}
              disabled={busy}
              title={sc.description}
            >
              {sc.label}
            </button>
          ))}
        </div>

        <div className="btn-group">
          <span className={`status-pill status-${status}`}>
            {status} · t={t}/60
          </span>
          <button
            className="btn primary"
            onClick={onStep}
            disabled={isPlaying || busy || status !== "running"}
          >
            Step
          </button>
          <button
            className={`btn ${isPlaying ? "danger" : "success"}`}
            onClick={onTogglePlay}
            disabled={busy || (!isPlaying && status !== "running")}
          >
            {isPlaying ? "Pause" : "Play"}
          </button>
          <button className="btn" onClick={onReset} disabled={busy}>
            Reset
          </button>
        </div>
      </div>

      {activeScenario && (
        <p className="muted" style={{ marginTop: "-0.4rem", marginBottom: "0.75rem" }}>
          {activeScenario.description}
        </p>
      )}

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

      <div className="main-layout">
        <div className="grids-pair">
          <div>
            <GridCanvas
              title="Imagination (World Model)"
              subtitle={
                imagined
                  ? `Risk: ${Math.round(imagined.collision_risk * 100)}% · Step ${futureStep}/${maxHorizon}`
                  : "Waiting for step"
              }
              state={lastStep?.before || state}
              mode="imagination"
              imagined={imagined}
              futureStep={futureStep}
            />
            <div className="card" style={{ marginTop: "0.65rem", padding: "0.75rem" }}>
              <div className="slider-row" style={{ marginTop: 0 }}>
                <span>Future step:</span>
                <input
                  type="range"
                  min={1}
                  max={maxHorizon}
                  value={futureStep}
                  onChange={(e) => setFutureStep(Number(e.target.value))}
                  disabled={!imagined}
                />
                <strong>
                  {futureStep}/{maxHorizon}
                </strong>
              </div>
              <div className="muted" style={{ marginTop: "0.5rem", fontSize: "0.8rem" }}>
                Model uncertainty (steps 1–{maxHorizon}), highest{" "}
                {Math.max(0, ...(imagined?.uncertainty || [])).toFixed(3)}, full bar = 0.05
              </div>
              <div className="uncertainty-bars">
                {(imagined?.uncertainty || [0]).map((u, idx) => (
                  <div key={idx} className="unc-col" title={`Step ${idx + 1}: ${u.toFixed(3)}`}>
                    <div
                      className={`unc-bar ${idx + 1 === futureStep ? "selected" : ""}`}
                      style={{ height: `${Math.min(100, Math.max(4, Math.round((u / 0.05) * 100)))}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="legend">
                <span className="legend-item">
                  <span className="swatch" style={{ background: "#38bdf8" }} /> Ghost robot
                </span>
                <span className="legend-item">
                  <span className="swatch" style={{ background: "#f59e0b" }} /> Forklift heatmap
                </span>
              </div>
            </div>
          </div>

          <div>
            <GridCanvas
              title="Reality (Simulator)"
              subtitle={mismatches.length ? `${mismatches.length} mismatch(es)` : "Matches prediction"}
              state={state}
              mode="reality"
              predictedNext={lastStep?.predicted_next || null}
              onCellClick={handleCellClick}
              interactiveHint={`Click a cell (${tool})`}
            />
            <div className="card" style={{ marginTop: "0.65rem", padding: "0.75rem" }}>
              <div className="legend" style={{ marginTop: 0 }}>
                <span className="legend-item">
                  <span className="swatch" style={{ background: "#38bdf8" }} /> Robot
                </span>
                <span className="legend-item">
                  <span className="swatch" style={{ background: "#22c55e" }} /> Goal
                </span>
                <span className="legend-item">
                  <span className="swatch" style={{ background: "#f59e0b" }} /> Forklift
                </span>
                <span className="legend-item">
                  <span className="swatch" style={{ border: "2px solid #ef4444" }} /> Mismatch
                </span>
              </div>
              {mismatches.length > 0 ? (
                <div style={{ marginTop: "0.5rem", color: "#fca5a5", fontSize: "0.82rem" }}>
                  {mismatches.map((msg, i) => (
                    <div key={i}>• {msg}</div>
                  ))}
                </div>
              ) : (
                <div className="muted" style={{ marginTop: "0.5rem", fontSize: "0.82rem" }}>
                  Click cells on the Reality grid to {tool.replace("_", " ")}.
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="side-stack">
          <MovePanel candidates={lastStep?.candidates || []} chosen={lastStep?.chosen ?? null} />
          <SurpriseMeter history={surpriseHistory} threshold={surpriseThreshold} />
        </div>
      </div>
    </div>
  );
}
