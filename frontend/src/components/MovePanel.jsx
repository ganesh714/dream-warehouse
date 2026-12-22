import React from "react";

const ACTION_NAMES = ["Up", "Down", "Left", "Right", "Wait"];
const ACTION_ARROWS = ["↑", "↓", "←", "→", "⏸"];

export default function MovePanel({ candidates = [], chosen = null }) {
  return (
    <div className="card">
      <div className="grid-card-header">
        <h3>Planner Moves</h3>
        <span className="muted">score = steps + 10 × risk</span>
      </div>
      {candidates.length === 0 ? (
        <p className="muted" style={{ margin: 0 }}>
          Click <strong>Step</strong> or <strong>Play</strong> to inspect imagined candidate plans.
        </p>
      ) : (
        <table className="move-table">
          <thead>
            <tr>
              <th>Move</th>
              <th>To Goal</th>
              <th>Risk</th>
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {candidates.map((cand, idx) => {
              const first = cand.actions[0];
              const isChosen = idx === chosen;
              return (
                <tr key={idx} className={`move-row ${isChosen ? "chosen" : ""}`}>
                  <td>
                    <strong>
                      {ACTION_ARROWS[first]} {ACTION_NAMES[first]}
                    </strong>
                    {isChosen && (
                      <span
                        style={{
                          marginLeft: 6,
                          fontSize: "0.72rem",
                          color: "#7dd3fc",
                          fontWeight: 700,
                        }}
                      >
                        CHOSEN
                      </span>
                    )}
                  </td>
                  <td>{cand.steps_to_goal}</td>
                  <td>{Math.round(cand.collision_risk * 100)}%</td>
                  <td>{cand.score.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
