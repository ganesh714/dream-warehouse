import React from "react";
import { ACTIONS, percent } from "../actions";

export default function MovePanel({ candidates = [], chosen = null }) {
  return (
    <section>
      <h2>Options for this move</h2>
      {candidates.length === 0 ? (
        <p className="small options-empty">
          Press Play or Step to see the risk of each move.
        </p>
      ) : (
        <ul className="options">
          {candidates.map((cand, idx) => {
            const isChosen = idx === chosen;
            const risk = cand.collision_risk;
            return (
              <li key={cand.actions[0]} className={isChosen ? "option chosen" : "option"}>
                <span>{ACTIONS[cand.actions[0]].name}</span>
                <span className="bar">
                  <span
                    className={risk >= 0.5 ? "bar-fill danger" : "bar-fill"}
                    style={{ width: `${risk * 100}%` }}
                  />
                </span>
                <span className="option-risk">{percent(risk)}</span>
                <span className="small option-detail">
                  {isChosen && "Chosen. "}
                  {cand.steps_to_goal} {cand.steps_to_goal === 1 ? "step" : "steps"} to goal, score{" "}
                  {cand.score.toFixed(1)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
