import React, { useEffect, useRef, useState } from "react";
import { runCounterfactual } from "../api";
import { ACTIONS, percent } from "../actions";
import GridCanvas from "../components/GridCanvas";

const MAX_ACTIONS = 10;

function PlanBuilder({ label, note, actions, onChange }) {
  const isFull = actions.length >= MAX_ACTIONS;

  return (
    <section>
      <div className="section-head">
        <h2>{label}</h2>
        <span className="small">
          {actions.length} of {MAX_ACTIONS} moves
        </span>
      </div>
      <div className="plan-buttons">
        {ACTIONS.map(({ name, arrow }, id) => (
          <button
            key={name}
            className="btn"
            aria-label={`Add ${name} to ${label}`}
            onClick={() => onChange([...actions, id])}
            disabled={isFull}
          >
            <span aria-hidden="true">{arrow}</span> {name}
          </button>
        ))}
        <button
          className="btn quiet"
          aria-label={`Clear ${label}`}
          onClick={() => onChange([])}
          disabled={actions.length === 0}
        >
          Clear
        </button>
      </div>
      {actions.length === 0 ? (
        <p className="small chips">{note}</p>
      ) : (
        <ol className="chips">
          {actions.map((a, idx) => (
            <li key={idx}>
              <button
                className="chip"
                aria-label={`Remove move ${idx + 1}, ${ACTIONS[a].name}, from ${label}`}
                title="Remove this move"
                onClick={() => onChange(actions.filter((_, i) => i !== idx))}
              >
                <span aria-hidden="true">{ACTIONS[a].arrow}</span> {ACTIONS[a].name}
                <span aria-hidden="true" className="chip-remove">
                  ×
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function getOutcome(run) {
  if (run.collision_step !== null) {
    return { text: `hit at step ${run.collision_step + 1}`, tone: "danger" };
  }
  if (run.goal_step !== null) {
    return { text: `goal reached at step ${run.goal_step + 1}`, tone: "goal" };
  }
  return { text: "no collision" };
}

export default function Counterfactual({ sessionId, state, t, initialPlanA, replayCase, onError }) {
  const [replay] = useState(replayCase); // fixed for as long as this page is open
  const autoRan = useRef(false);
  const [planA, setPlanA] = useState(initialPlanA?.length ? initialPlanA.slice(0, 10) : [0, 0, 3, 3]);
  const [planB, setPlanB] = useState(replay ? [] : [4, 4, 0, 0, 3]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  async function handleSimulate() {
    onError("");
    const entered = [
      { label: "Plan A", actions: planA },
      { label: "Plan B", actions: planB },
    ].filter((plan) => plan.actions.length > 0);
    if (entered.length === 0) {
      onError("Both plans are empty. Add at least one move to a plan.");
      return;
    }
    setLoading(true);
    try {
      const data = await runCounterfactual(
        sessionId,
        entered.map((plan) => plan.actions)
      );
      setResult({ ...data, labels: entered.map((plan) => plan.label) });
    } catch (err) {
      onError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!replay || autoRan.current) return;
    autoRan.current = true;
    handleSimulate();
  }, []);

  return (
    <div>
      <div className="page-intro">
        <h1 className="page-title">What if the robot moved differently?</h1>
        <p className="lead">
          Try two plans from the same moment. Both face the same forklifts and the same luck.
        </p>
        <p className="small">
          This is a counterfactual test from move {t} of your run. The run itself does not change.
        </p>
      </div>

      {replay && (
        <section className="replay-note">
          <h2>{replay.title}</h2>
          <p>{replay.note}</p>
        </section>
      )}

      <div className="plans">
        <PlanBuilder
          label="Plan A"
          note="No moves yet. Add up to 10."
          actions={planA}
          onChange={setPlanA}
        />
        <PlanBuilder
          label="Plan B"
          note="No moves yet. Plan B is optional."
          actions={planB}
          onChange={setPlanB}
        />
      </div>

      <div className="cf-actions">
        <button
          className="btn primary"
          onClick={handleSimulate}
          disabled={loading || !sessionId}
        >
          {loading ? "Comparing..." : "Compare plans"}
        </button>
      </div>

      <div aria-live="polite">
        {result?.predicted.plans.map((plan, idx) => {
          const run = result.actual[idx];
          const label = result.labels[idx];
          const outcome = getOutcome(run);
          const steps = plan.actions.length;

          return (
            <section key={label} className="plan-result">
              <div className="verdict">
                <h2 className={outcome.tone}>
                  {label}: {percent(plan.collision_risk)} risk, {outcome.text}
                </h2>
                <p className="lead">{plan.actions.map((a) => ACTIONS[a].name).join(", ")}</p>
              </div>
              <div className="stage">
                <GridCanvas
                  title="Imagined"
                  subtitle={`${plan.futures.length} futures, ${steps} ${steps === 1 ? "step" : "steps"} ahead`}
                  state={state}
                  mode="counterfactual-pred"
                  imagined={plan}
                  futureStep={steps}
                />
                <GridCanvas
                  title="Real"
                  subtitle={outcome.text[0].toUpperCase() + outcome.text.slice(1)}
                  state={state}
                  mode="counterfactual-real"
                  actualRun={run}
                />
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
