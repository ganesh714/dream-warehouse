import React, { useState } from "react";
import { runCounterfactual } from "../api";
import GridCanvas from "../components/GridCanvas";

const ACTION_LABELS = [
  { id: 0, symbol: "↑", name: "Up" },
  { id: 1, symbol: "↓", name: "Down" },
  { id: 2, symbol: "←", name: "Left" },
  { id: 3, symbol: "→", name: "Right" },
  { id: 4, symbol: "⏸", name: "Wait" },
];

function PlanBuilder({ label, actions, onChange }) {
  function addAction(a) {
    if (actions.length >= 10) return;
    onChange([...actions, a]);
  }

  return (
    <div className="card">
      <div className="grid-card-header">
        <h3>{label}</h3>
        <span className="muted">{actions.length}/10 actions</span>
      </div>
      <div className="btn-group">
        {ACTION_LABELS.map((act) => (
          <button
            key={act.id}
            className="btn"
            onClick={() => addAction(act.id)}
            disabled={actions.length >= 10}
          >
            {act.symbol} {act.name}
          </button>
        ))}
        <button
          className="btn"
          onClick={() => onChange(actions.slice(0, -1))}
          disabled={actions.length === 0}
        >
          Undo
        </button>
        <button className="btn" onClick={() => onChange([])} disabled={actions.length === 0}>
          Clear
        </button>
      </div>
      <div className="action-chips">
        {actions.length === 0 ? (
          <span className="muted">No actions (optional for Plan B)</span>
        ) : (
          actions.map((a, idx) => (
            <span key={idx} className="chip">
              {idx + 1}. {ACTION_LABELS[a].symbol} {ACTION_LABELS[a].name}
            </span>
          ))
        )}
      </div>
    </div>
  );
}

export default function Counterfactual({ sessionId, state, t, initialPlanA, onError }) {
  const [planA, setPlanA] = useState(initialPlanA?.length ? initialPlanA.slice(0, 10) : [0, 0, 3, 3]);
  const [planB, setPlanB] = useState([4, 4, 0, 0, 3]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleSimulate() {
    onError("");
    const plans = [];
    if (planA.length > 0) plans.push(planA);
    if (planB.length > 0) plans.push(planB);
    if (plans.length === 0) {
      onError("Enter at least one plan with 1 to 10 actions.");
      return;
    }
    setLoading(true);
    try {
      const data = await runCounterfactual(sessionId, plans);
      setResult(data);
    } catch (err) {
      onError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="card controls-bar">
        <div>
          <strong>Counterfactual Simulation</strong>{" "}
          <span className="muted">
            Compare 1 or 2 "what-if" plans from the current state (t={t}). Session state is never modified.
          </span>
        </div>
        <button className="btn primary" onClick={handleSimulate} disabled={loading || !sessionId}>
          {loading ? "Simulating..." : "Run Counterfactual"}
        </button>
      </div>

      <div className="cf-plans-grid">
        <PlanBuilder label="Plan A" actions={planA} onChange={setPlanA} />
        <PlanBuilder label="Plan B (optional)" actions={planB} onChange={setPlanB} />
      </div>

      {result &&
        result.predicted.plans.map((predPlan, idx) => {
          const actualRun = result.actual[idx];
          const predGoal = predPlan.futures.some((f) => f.goal_step !== null);
          const actualCollision = actualRun.collision_step !== null;
          const actualGoal = actualRun.goal_step !== null;

          return (
            <div key={idx} className="card" style={{ marginBottom: "1rem" }}>
              <div className="grid-card-header">
                <h3>Plan {idx === 0 ? "A" : "B"} Results</h3>
                <span className="muted">
                  Actions:{" "}
                  {predPlan.actions.map((a) => ACTION_LABELS[a].symbol).join(" ")}
                </span>
              </div>

              <div className="grids-pair">
                <div>
                  <GridCanvas
                    title={`Plan ${idx === 0 ? "A" : "B"} · Predicted (AI)`}
                    subtitle={`Collision risk: ${Math.round(predPlan.collision_risk * 100)}% · Reached goal in some future: ${predGoal ? "Yes" : "No"}`}
                    state={state}
                    mode="counterfactual-pred"
                    imagined={predPlan}
                    futureStep={predPlan.actions.length}
                  />
                </div>
                <div>
                  <GridCanvas
                    title={`Plan ${idx === 0 ? "A" : "B"} · Reality (Simulator)`}
                    subtitle={
                      actualCollision
                        ? `Collision at step ${actualRun.collision_step + 1}`
                        : actualGoal
                          ? `Reached goal at step ${actualRun.goal_step + 1}`
                          : "Completed without collision or goal"
                    }
                    state={state}
                    mode="counterfactual-real"
                    actualRun={actualRun}
                  />
                </div>
              </div>
            </div>
          );
        })}
    </div>
  );
}
