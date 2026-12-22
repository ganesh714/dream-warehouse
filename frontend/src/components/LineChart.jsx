import React, { useRef, useState } from "react";
import useWidth from "../useWidth";

// In drawing order: the best possible line stays visible on top of the model.
const SERIES = [
  { key: "no_change", label: "No change", color: "var(--ink-soft)", width: 2, dash: "2 4" },
  { key: "straight_line", label: "Straight line", color: "var(--fork-path)", width: 2 },
  { key: "world_model", label: "World model", color: "var(--robot)", width: 4 },
  { key: "best_possible", label: "Best possible", color: "var(--ink)", width: 2, dash: "7 5" },
];
const LEGEND_ORDER = ["world_model", "best_possible", "straight_line", "no_change"];

const HEIGHT = 280;
const PAD = { left: 48, top: 12, bottom: 48 };
const LABEL_SPACE = 104;
const LABEL_GAP = 18;

function LineKey({ line: { color, width, dash } }) {
  return (
    <svg width="28" height="8" aria-hidden="true">
      <line x1="0" y1="4" x2="28" y2="4" stroke={color} strokeWidth={width} strokeDasharray={dash} />
    </svg>
  );
}

function getTicks(max) {
  const step = [0.25, 0.5, 1, 2, 5, 10].find((s) => max / s <= 5) || max / 4;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

export default function LineChart({ title, note, horizon = [], seriesMap = {}, format, maxY = null }) {
  const plotRef = useRef(null);
  const width = useWidth(plotRef);
  const [active, setActive] = useState(null);

  const series = SERIES.filter(({ key }) => seriesMap[key]?.length);
  const byLegend = LEGEND_ORDER.map((key) => series.find((s) => s.key === key)).filter(Boolean);
  const hasData = series.length > 0 && horizon.length > 0;

  const ticks = getTicks(maxY ?? Math.max(0.1, ...series.flatMap(({ key }) => seriesMap[key])));
  const top = ticks[ticks.length - 1];
  const showEndLabels = width >= 440;
  const right = width - (showEndLabels ? LABEL_SPACE : 12);
  const bottom = HEIGHT - PAD.bottom;
  const x = (i) => PAD.left + (i / Math.max(1, horizon.length - 1)) * (right - PAD.left);
  const y = (v) => bottom - (v / top) * (bottom - PAD.top);

  // Name a line at its end only where the names do not run into each other.
  const endLabels = [];
  for (const s of byLegend) {
    const at = y(seriesMap[s.key][seriesMap[s.key].length - 1]);
    if (endLabels.every((other) => Math.abs(other.at - at) >= LABEL_GAP)) endLabels.push({ ...s, at });
  }

  function handleMove(e) {
    const rect = plotRef.current.getBoundingClientRect();
    const part = (e.clientX - rect.left - PAD.left) / (right - PAD.left);
    const i = Math.round(part * (horizon.length - 1));
    setActive(Math.max(0, Math.min(horizon.length - 1, i)));
  }

  function handleKey(e) {
    const change = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!change) return;
    e.preventDefault();
    setActive((i) => Math.max(0, Math.min(horizon.length - 1, (i ?? 0) + change)));
  }

  return (
    <section className="chart">
      <h2>{title}</h2>
      <p className="small">{note}</p>

      {!hasData ? (
        <p>No test results in metrics.json yet.</p>
      ) : (
        <>
          <div className="legend small">
            {byLegend.map((s) => (
              <span key={s.key}>
                <LineKey line={s} /> {s.label}
              </span>
            ))}
          </div>

          <div
            ref={plotRef}
            className="plot"
            tabIndex={0}
            role="group"
            aria-label={`${title}, chart. Use the left and right arrow keys to read values.`}
            onPointerMove={handleMove}
            onPointerDown={handleMove}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive((i) => i ?? 0)}
            onBlur={() => setActive(null)}
            onKeyDown={handleKey}
          >
            {width > 0 && (
              <svg width={width} height={HEIGHT} aria-hidden="true">
                {ticks.map((tick) => (
                  <g key={tick}>
                    <line x1={PAD.left} x2={right} y1={y(tick)} y2={y(tick)} className="gridline" />
                    <text x={PAD.left - 8} y={y(tick) + 5} textAnchor="end">
                      {format(tick, true)}
                    </text>
                  </g>
                ))}
                {horizon.map((step, i) => (
                  <text key={step} x={x(i)} y={bottom + 20} textAnchor="middle">
                    {step}
                  </text>
                ))}
                <text x={(PAD.left + right) / 2} y={HEIGHT - 6} textAnchor="middle">
                  Steps ahead
                </text>
                {active !== null && (
                  <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={bottom} className="crosshair" />
                )}
                {series.map((s) => (
                  <polyline
                    key={s.key}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={s.width}
                    strokeDasharray={s.dash}
                    strokeLinejoin="round"
                    points={seriesMap[s.key].map((v, i) => `${x(i)},${y(v)}`).join(" ")}
                  />
                ))}
                {showEndLabels &&
                  endLabels.map((s) => (
                    <text key={s.key} x={right + 10} y={s.at + 5} className="end-label">
                      {s.label}
                    </text>
                  ))}
              </svg>
            )}
            {active !== null && (
              <div
                className="readout"
                role="status"
                style={
                  x(active) > width / 2 ? { right: width - x(active) + 12 } : { left: x(active) + 12 }
                }
              >
                <span>
                  {horizon[active]} {horizon[active] === 1 ? "step" : "steps"} ahead
                </span>
                {byLegend.map((s) => (
                  <span key={s.key}>
                    <LineKey line={s} /> <strong>{format(seriesMap[s.key][active])}</strong> {s.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          <details>
            <summary className="small">Show as a table</summary>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Steps ahead</th>
                    {byLegend.map((s) => (
                      <th key={s.key} scope="col">
                        {s.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {horizon.map((step, i) => (
                    <tr key={step}>
                      <th scope="row">{step}</th>
                      {byLegend.map((s) => (
                        <td key={s.key}>{format(seriesMap[s.key][i])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
