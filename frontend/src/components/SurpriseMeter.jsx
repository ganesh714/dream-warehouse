import React from "react";

export default function SurpriseMeter({ history = [], threshold = 0 }) {
  const recent = history.slice(-5);
  const avg = recent.length > 0 ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
  const ready = recent.length === 5; // the threshold was measured on 5-move averages
  const isHigh = ready && avg > threshold;
  const scaleMax = threshold * 2 || 1;

  let note = "Average of the last 5 moves. Reality matches the model.";
  if (!ready) note = `Warming up, ${recent.length} of 5 moves`;
  else if (isHigh) note = "Reality no longer matches what the model learned.";

  return (
    <section>
      <h2>Surprise</h2>
      <div className="section-head surprise-values">
        <span>{avg.toFixed(2)}</span>
        <span className="small">Alarm at {threshold.toFixed(2)}</span>
      </div>
      <div className="surprise-bar">
        <div
          className={isHigh ? "bar-fill danger" : "bar-fill"}
          style={{ width: `${Math.min(100, (avg / scaleMax) * 100)}%` }}
        />
        <div className="surprise-limit" style={{ left: `${(threshold / scaleMax) * 100}%` }} />
      </div>
      <p className={isHigh ? "small alarm" : "small"}>{note}</p>
    </section>
  );
}
