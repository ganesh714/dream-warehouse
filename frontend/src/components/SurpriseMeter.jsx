import React from "react";

export default function SurpriseMeter({ history = [], threshold = 0 }) {
  const recent = history.slice(-5);
  const avg = recent.length > 0 ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
  const latest = history.length > 0 ? history[history.length - 1] : 0;
  const ready = recent.length === 5; // the threshold was measured on 5-move averages
  const isHigh = ready && avg > threshold;
  const scaleMax = Math.max(threshold * 2, avg * 1.2, 1.0);
  const pct = Math.min(100, (avg / scaleMax) * 100);

  return (
    <div className="card">
      <div className="grid-card-header">
        <h3>Surprise Meter</h3>
        <span className="muted">Avg last 5 moves</span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <strong style={{ fontSize: "1.25rem", color: isHigh ? "#fca5a5" : "#e2e8f0" }}>
          {avg.toFixed(3)}
        </strong>
        <span className="muted">
          Latest: {latest.toFixed(3)} · Threshold: {threshold.toFixed(3)}
        </span>
      </div>
      <div className="meter-track">
        <div
          className="meter-fill"
          style={{
            width: `${pct}%`,
            backgroundColor: isHigh ? "#ef4444" : "#38bdf8",
          }}
        />
      </div>
      {!ready && (
        <div className="muted" style={{ fontSize: "0.82rem" }}>
          Warming up: {recent.length} of 5 moves
        </div>
      )}
      {isHigh && (
        <div style={{ color: "#fca5a5", fontSize: "0.82rem", fontWeight: 600 }}>
          High surprise: reality is diverging from the world model.
        </div>
      )}
      {recent.length > 0 && (
        <div className="muted" style={{ marginTop: "0.35rem", fontSize: "0.78rem" }}>
          Last {recent.length}: {recent.map((v) => v.toFixed(2)).join(" · ")}
        </div>
      )}
    </div>
  );
}
