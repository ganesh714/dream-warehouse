import React, { useEffect, useState } from "react";
import { getMetrics } from "../api";

const SERIES_COLORS = {
  world_model: "#38bdf8",
  no_change: "#94a3b8",
  straight_line: "#f59e0b",
  best_possible: "#22c55e",
};

const SERIES_LABELS = {
  world_model: "World Model",
  no_change: "No Change",
  straight_line: "Straight Line",
  best_possible: "Best Possible",
};

function LineChart({ title, horizon = [], seriesMap = {}, yLabel = "", maxY = null }) {
  const keys = Object.keys(seriesMap);
  const allValues = keys.flatMap((k) => seriesMap[k] || []);
  const hasData = allValues.length > 0 && horizon.length > 0;

  const w = 520;
  const h = 230;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const yMax = maxY ?? (allValues.length ? Math.max(...allValues, 0.1) * 1.1 : 1);

  return (
    <div className="card">
      <div className="grid-card-header">
        <h3>{title}</h3>
        <span className="muted">{yLabel}</span>
      </div>

      {!hasData ? (
        <p className="muted" style={{ margin: "1rem 0" }}>
          No evaluation curve data yet (stand-in placeholder in <code>metrics.json</code>).
        </p>
      ) : (
        <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "auto", display: "block" }}>
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const y = padT + plotH * (1 - frac);
            const val = yMax * frac;
            return (
              <g key={frac}>
                <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#1e293b" strokeWidth="1" />
                <text x={padL - 6} y={y + 4} fill="#94a3b8" fontSize="10" textAnchor="end">
                  {val.toFixed(2)}
                </text>
              </g>
            );
          })}

          {horizon.map((step, i) => {
            const x = padL + (i / Math.max(1, horizon.length - 1)) * plotW;
            return (
              <text key={step} x={x} y={h - 8} fill="#94a3b8" fontSize="10" textAnchor="middle">
                {step}
              </text>
            );
          })}

          {keys.map((key) => {
            const vals = seriesMap[key] || [];
            if (!vals.length) return null;
            const pts = vals
              .map((v, i) => {
                const x = padL + (i / Math.max(1, horizon.length - 1)) * plotW;
                const y = padT + plotH * (1 - Math.min(1, v / yMax));
                return `${x},${y}`;
              })
              .join(" ");
            return (
              <polyline
                key={key}
                fill="none"
                stroke={SERIES_COLORS[key] || "#fff"}
                strokeWidth="2.5"
                points={pts}
              />
            );
          })}
        </svg>
      )}

      <div className="legend">
        {keys.map((k) => (
          <span key={k} className="legend-item">
            <span className="swatch" style={{ background: SERIES_COLORS[k] || "#fff" }} />
            {SERIES_LABELS[k] || k}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Metrics({ onReplayCase }) {
  const [metrics, setMetrics] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    getMetrics()
      .then(setMetrics)
      .catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="error-box">{err}</div>;
  if (!metrics) return <div className="card">Loading metrics...</div>;

  const tr = metrics.training || {};
  const te = metrics.test || {};

  return (
    <div>
      <div className="stats-row">
        <div className="stat-box">
          <div className="muted">Model Version</div>
          <div className="stat-val">{metrics.model_version}</div>
        </div>
        <div className="stat-box">
          <div className="muted">Training Layouts</div>
          <div className="stat-val">{tr.layouts ?? 0}</div>
        </div>
        <div className="stat-box">
          <div className="muted">Transitions</div>
          <div className="stat-val">{(tr.transitions ?? 0).toLocaleString()}</div>
        </div>
        <div className="stat-box">
          <div className="muted">Ensemble Models</div>
          <div className="stat-val">{tr.models ?? 0}</div>
        </div>
        <div className="stat-box">
          <div className="muted">Test Runs</div>
          <div className="stat-val">{te.runs ?? 0}</div>
        </div>
        <div className="stat-box">
          <div className="muted">Surprise Threshold</div>
          <div className="stat-val">{metrics.surprise_threshold ?? 0}</div>
        </div>
      </div>

      <div className="metrics-grid" style={{ marginBottom: "1rem" }}>
        <LineChart
          title="Forklift Accuracy (Steps 1–10)"
          horizon={metrics.horizon}
          seriesMap={metrics.forklift_accuracy}
          yLabel="Exact match (0–1)"
          maxY={1}
        />
        <LineChart
          title="Forklift Error (Steps 1–10)"
          horizon={metrics.horizon}
          seriesMap={metrics.forklift_error_cells}
          yLabel="Grid cells"
        />
      </div>

      <div className="metrics-grid" style={{ marginBottom: "1rem" }}>
        <LineChart
          title="Robot Accuracy (Steps 1–10)"
          horizon={metrics.horizon}
          seriesMap={metrics.robot_accuracy}
          yLabel="Exact match (0–1)"
          maxY={1}
        />

        <div className="card">
          <div className="grid-card-header">
            <h3>Model Details & Limitations</h3>
          </div>
          <p className="muted" style={{ marginTop: 0 }}>
            Parameters/model: {tr.parameters_per_model ?? 0} · Epochs: {tr.epochs ?? 0} · Seeds:{" "}
            {(tr.seeds || []).join(", ") || "none"} · Test layouts: {te.layouts ?? 0}
          </p>
          <ul style={{ paddingLeft: "1.2rem", margin: 0 }}>
            {(metrics.limitations || []).map((item, idx) => (
              <li key={idx} style={{ marginBottom: "0.35rem" }}>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="card">
        <div className="grid-card-header">
          <h3>Failure Cases</h3>
          <span className="muted">Replay any recorded failure in the live app</span>
        </div>
        {(metrics.failure_cases || []).length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No recorded failure cases in <code>metrics.json</code> yet.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
            {metrics.failure_cases.map((fc, idx) => (
              <div key={idx} className="failure-item">
                <div>
                  <strong>{fc.title || `Failure Case #${idx + 1}`}</strong>
                  <div className="muted">{fc.note}</div>
                </div>
                <button className="btn primary" onClick={() => onReplayCase(fc)}>
                  Replay
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
