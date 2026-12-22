import React, { useEffect, useRef } from "react";

const GRID_SIZE = 12;

const HEADING_ANGLES = {
  up: -Math.PI / 2,
  down: Math.PI / 2,
  left: Math.PI,
  right: 0,
};

function drawArrow(ctx, cx, cy, angle, len, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-len * 0.45, 0);
  ctx.lineTo(len * 0.45, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(len * 0.55, 0);
  ctx.lineTo(len * 0.15, -len * 0.28);
  ctx.lineTo(len * 0.15, len * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPolyline(ctx, points, cellPx, color, width, alpha = 1, dashed = false) {
  if (!points || points.length < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (dashed) ctx.setLineDash([4, 4]);
  ctx.beginPath();
  points.forEach(([r, c], idx) => {
    const x = (c + 0.5) * cellPx;
    const y = (r + 0.5) * cellPx;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();
}

export default function GridCanvas({
  title,
  subtitle,
  state,
  mode = "reality",
  imagined = null,
  futureStep = 1,
  predictedNext = null,
  actualRun = null,
  onCellClick = null,
  interactiveHint = "",
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !state) return;

    const dpr = window.devicePixelRatio || 1;
    const logicalSize = 420;
    canvas.width = logicalSize * dpr;
    canvas.height = logicalSize * dpr;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cell = logicalSize / GRID_SIZE;

    // Background
    ctx.fillStyle = "#090f1d";
    ctx.fillRect(0, 0, logicalSize, logicalSize);

    // Checkerboard subtle cells + grid lines
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#0d1526" : "#0b1221";
        ctx.fillRect(c * cell, r * cell, cell, cell);
      }
    }

    // Heatmap for imagination / counterfactual-pred
    if ((mode === "imagination" || mode === "counterfactual-pred") && imagined?.futures?.length) {
      const futures = imagined.futures;
      const maxLen = futures[0].robot.length;
      const stepIdx = Math.max(0, Math.min(futureStep - 1, maxLen - 1));
      const counts = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));

      for (const fut of futures) {
        const seen = new Set();
        for (const fid of Object.keys(fut.forklifts)) {
          const pos = fut.forklifts[fid][stepIdx];
          if (pos) seen.add(`${pos[0]},${pos[1]}`);
        }
        for (const key of seen) {
          const [r, c] = key.split(",").map(Number);
          counts[r][c] += 1;
        }
      }

      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const prob = counts[r][c] / futures.length;
          if (prob > 0) {
            ctx.fillStyle = `rgba(245, 158, 11, ${0.18 + 0.62 * prob})`;
            ctx.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
            if (prob >= 0.1) {
              ctx.fillStyle = "#fef3c7";
              ctx.font = "bold 9px Inter, sans-serif";
              ctx.textAlign = "center";
              ctx.textBaseline = "bottom";
              ctx.fillText(`${Math.round(prob * 100)}%`, (c + 0.5) * cell, (r + 0.94) * cell);
            }
          }
        }
      }
    }

    // Grid lines
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cell, 0);
      ctx.lineTo(i * cell, logicalSize);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cell);
      ctx.lineTo(logicalSize, i * cell);
      ctx.stroke();
    }

    // Shelves
    for (const [r, c] of state.shelves || []) {
      ctx.fillStyle = "#334155";
      ctx.fillRect(c * cell + 2, r * cell + 2, cell - 4, cell - 4);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(c * cell + 2.5, r * cell + 2.5, cell - 5, cell - 5);
    }

    // Goal
    if (state.goal) {
      const [gr, gc] = state.goal;
      const gx = (gc + 0.5) * cell;
      const gy = (gr + 0.5) * cell;
      ctx.save();
      ctx.fillStyle = "rgba(34, 197, 94, 0.22)";
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, cell * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#86efac";
      ctx.font = "bold 12px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("G", gx, gy + 0.5);
      ctx.restore();
    }

    // Ghost paths for imagination / counterfactual-pred
    if ((mode === "imagination" || mode === "counterfactual-pred") && imagined?.futures?.length) {
      const futures = imagined.futures;
      const maxLen = futures[0].robot.length;
      const stepIdx = Math.max(0, Math.min(futureStep - 1, maxLen - 1));

      for (const fut of futures) {
        const stopAt = fut.collision_step !== null ? Math.min(stepIdx + 1, fut.collision_step + 1) : stepIdx + 1;
        const rPath = [state.robot, ...fut.robot.slice(0, stopAt)];
        drawPolyline(ctx, rPath, cell, "#38bdf8", 2.2, 0.25);

        for (const f of state.forklifts || []) {
          const fHist = fut.forklifts[String(f.id)] || [];
          const fPath = [f.pos, ...fHist.slice(0, stopAt)];
          drawPolyline(ctx, fPath, cell, "#fb923c", 1.8, 0.2);
        }
      }

      // Draw ghost robot at selected futureStep (most common or first)
      const ghostRobot = futures[0].robot[stepIdx];
      if (ghostRobot) {
        const [rr, rc] = ghostRobot;
        ctx.save();
        ctx.strokeStyle = "#38bdf8";
        ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc((rc + 0.5) * cell, (rr + 0.5) * cell, cell * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Counterfactual actual run paths
    if (mode === "counterfactual-real" && actualRun) {
      const endIdx =
        actualRun.collision_step !== null
          ? actualRun.collision_step + 1
          : actualRun.goal_step !== null
            ? actualRun.goal_step + 1
            : actualRun.robot.length;

      for (const f of state.forklifts || []) {
        const fHist = actualRun.forklifts[String(f.id)] || [];
        drawPolyline(ctx, [f.pos, ...fHist.slice(0, endIdx)], cell, "#f59e0b", 2.5, 0.75, true);
        const lastPos = fHist[endIdx - 1] || f.pos;
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(lastPos[1] * cell + 7, lastPos[0] * cell + 7, cell - 14, cell - 14);
        ctx.fillStyle = "#090f1d";
        ctx.font = "bold 10px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(f.id), (lastPos[1] + 0.5) * cell, (lastPos[0] + 0.5) * cell);
      }

      const rSlice = actualRun.robot.slice(0, endIdx);
      drawPolyline(ctx, [state.robot, ...rSlice], cell, "#38bdf8", 3.2, 0.9);
      const endRobot = rSlice[rSlice.length - 1] || state.robot;
      ctx.fillStyle = actualRun.collision_step !== null ? "#ef4444" : "#38bdf8";
      ctx.beginPath();
      ctx.arc((endRobot[1] + 0.5) * cell, (endRobot[0] + 0.5) * cell, cell * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#090f1d";
      ctx.font = "bold 11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(actualRun.collision_step !== null ? "X" : "R", (endRobot[1] + 0.5) * cell, (endRobot[0] + 0.5) * cell);
      return;
    }

    // Current / real forklifts
    const isGhostBase = mode === "imagination" || mode === "counterfactual-pred";
    for (const f of state.forklifts || []) {
      const [fr, fc] = f.pos;
      const cx = (fc + 0.5) * cell;
      const cy = (fr + 0.5) * cell;
      ctx.save();
      ctx.globalAlpha = isGhostBase ? 0.5 : 1.0;
      ctx.fillStyle = "#f59e0b";
      ctx.strokeStyle = "#fef3c7";
      ctx.lineWidth = 1.5;
      const pad = 5;
      ctx.fillRect(fc * cell + pad, fr * cell + pad, cell - pad * 2, cell - pad * 2);
      ctx.strokeRect(fc * cell + pad, fr * cell + pad, cell - pad * 2, cell - pad * 2);
      drawArrow(ctx, cx, cy, HEADING_ANGLES[f.heading] ?? 0, cell * 0.45, "#090f1d");
      ctx.fillStyle = "#fff";
      ctx.font = "bold 9px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(String(f.id), fc * cell + 6, fr * cell + 5);
      ctx.restore();
    }

    // Current / real robot
    if (state.robot) {
      const [rr, rc] = state.robot;
      const rx = (rc + 0.5) * cell;
      const ry = (rr + 0.5) * cell;
      ctx.save();
      ctx.globalAlpha = isGhostBase ? 0.55 : 1.0;
      ctx.fillStyle = "#38bdf8";
      ctx.strokeStyle = "#e0f2fe";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, cell * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#090f1d";
      ctx.font = "bold 11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("R", rx, ry + 0.5);
      ctx.restore();
    }

    // Reality mismatches: red outline where predicted_next differs from reality
    if (mode === "reality" && predictedNext) {
      const mismatches = [];
      if (
        predictedNext.robot &&
        (predictedNext.robot[0] !== state.robot[0] || predictedNext.robot[1] !== state.robot[1])
      ) {
        mismatches.push({ pred: predictedNext.robot, actual: state.robot });
      }
      for (const f of state.forklifts || []) {
        const pred = predictedNext.forklifts?.[String(f.id)];
        if (pred && (pred[0] !== f.pos[0] || pred[1] !== f.pos[1])) {
          mismatches.push({ pred, actual: f.pos });
        }
      }

      for (const { pred, actual } of mismatches) {
        // Dashed red outline on predicted cell
        ctx.save();
        ctx.strokeStyle = "#f87171";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(pred[1] * cell + 3, pred[0] * cell + 3, cell - 6, cell - 6);
        ctx.restore();

        // Bold solid red outline on actual cell
        ctx.save();
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 3.5;
        ctx.strokeRect(actual[1] * cell + 2, actual[0] * cell + 2, cell - 4, cell - 4);
        ctx.restore();
      }
    }
  }, [state, mode, imagined, futureStep, predictedNext, actualRun]);

  function handleClick(e) {
    if (!onCellClick || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const col = Math.floor((x / rect.width) * GRID_SIZE);
    const row = Math.floor((y / rect.height) * GRID_SIZE);
    if (row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE) {
      onCellClick(row, col);
    }
  }

  return (
    <div className="card">
      <div className="grid-card-header">
        <h3>{title}</h3>
        {subtitle && <span className="muted">{subtitle}</span>}
      </div>
      <div className="canvas-wrap">
        <canvas
          ref={canvasRef}
          className="grid-canvas"
          style={{ cursor: onCellClick ? "crosshair" : "default" }}
          onClick={handleClick}
          title={interactiveHint || title}
        />
      </div>
    </div>
  );
}
