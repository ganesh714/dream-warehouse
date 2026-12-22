import React, { useEffect, useState } from "react";
import { getMetrics } from "../api";
import LineChart from "../components/LineChart";
import { plainError } from "../messages";

const asPercent = (v, isTick) => `${(v * 100).toFixed(isTick ? 0 : 1)}%`;
const asCells = (v, isTick) => (isTick ? String(v) : v.toFixed(2));

export default function Metrics({ onReplayCase }) {
  const [metrics, setMetrics] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    getMetrics()
      .then(setMetrics)
      .catch((e) => setErr(e.message));
  }, []);

  if (err) {
    return (
      <div className="message" role="alert">
        {plainError(err)}
      </div>
    );
  }
  if (!metrics) return <p className="lead">Loading results...</p>;

  const training = metrics.training || {};
  const test = metrics.test || {};
  const failures = metrics.failure_cases || [];
  const limitations = metrics.limitations || [];
  const count = (n) => (n ?? 0).toLocaleString("en-US");

  const details = [
    ["Model version", metrics.model_version],
    ["Trained models", count(training.models)],
    ["Parameters per model", count(training.parameters_per_model)],
    ["Training layouts", count(training.layouts)],
    ["Training transitions", count(training.transitions)],
    ["Epochs", count(training.epochs)],
    ["Seeds", (training.seeds || []).join(", ") || "None"],
    ["Test layouts", count(test.layouts)],
    ["Test runs", count(test.runs)],
    ["Surprise threshold", metrics.surprise_threshold ?? 0],
  ];

  return (
    <div className="results">
      <div className="page-intro">
        <h1 className="page-title">How good are the predictions?</h1>
        <p className="lead">
          Tested on {count(test.layouts)} warehouse layouts the model never saw in training.
        </p>
      </div>

      <div className="charts">
        <LineChart
          title="Forklift accuracy"
          note="How often the predicted cell is exactly right. Higher is better."
          horizon={metrics.horizon}
          seriesMap={metrics.forklift_accuracy}
          format={asPercent}
          maxY={1}
        />
        <LineChart
          title="Forklift error"
          note="Average distance from the real position, in cells. Lower is better."
          horizon={metrics.horizon}
          seriesMap={metrics.forklift_error_cells}
          format={asCells}
        />
        <LineChart
          title="Robot accuracy"
          note="How often the predicted cell is exactly right. Higher is better."
          horizon={metrics.horizon}
          seriesMap={metrics.robot_accuracy}
          format={asPercent}
          maxY={1}
        />
      </div>

      <section>
        <h2>Failure cases</h2>
        {failures.length === 0 ? (
          <p className="ruled">No failure cases in metrics.json yet.</p>
        ) : (
          <ul className="failures">
            {failures.map((failure, idx) => (
              <li key={idx} className="ruled">
                <div>
                  <h3>{failure.title || `Failure case ${idx + 1}`}</h3>
                  <p>{failure.note}</p>
                </div>
                <button
                  className="btn"
                  aria-label={`Replay ${failure.title || `failure case ${idx + 1}`}`}
                  onClick={() => onReplayCase(failure)}
                >
                  Replay
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Limitations</h2>
        <ul className="limitations">
          {limitations.map((item, idx) => (
            <li key={idx} className="ruled">
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Training details</h2>
        <dl className="details">
          {details.map(([name, value]) => (
            <div key={name} className="ruled">
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
