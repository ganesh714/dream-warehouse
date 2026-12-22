import React, { useEffect, useRef, useState } from "react";
import useWidth from "../useWidth";

const GRID_SIZE = 12;

const HEADING_ANGLES = {
  up: -Math.PI / 2,
  down: Math.PI / 2,
  left: Math.PI,
  right: 0,
};

const INK = "#14233B";
const FORK = "#F2A900";

const NIGHT = {
  grid: "#1B2D4A",
  line: "#263B5C",
  shelf: "#56739F",
  shelfDetail: "#7A95BE",
  goal: "#5FD08C",
  robot: "#6FB2FF",
  forkPath: "#FFC94A",
  danger: "#FF8A7A",
  mast: "#FFFFFF",
};

const DAY = {
  grid: "#E8ECEA",
  line: "#D3DAD7",
  shelf: "#71808B",
  shelfDetail: "#97A5AE",
  goal: "#1B7A43",
  robot: "#0A5FB8",
  forkPath: "#9A6700",
  danger: "#BF2419",
  mast: INK,
};

const LABEL_FONT = '"Barlow Semi Condensed"';
const labelFont = (px) => `600 ${px}px ${LABEL_FONT}, sans-serif`;

const fontsLoaded = Promise.all([
  document.fonts.load(labelFont(14)),
  document.fonts.ready,
]).catch(() => {});

const samePos = (a, b) => a[0] === b[0] && a[1] === b[1];

const MOVE_MS = 180;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/** True when some object moved one cell and none moved further, so it can slide. */
function isOneMove(from, to) {
  if (!from || !to || from === to) return false;
  const lifts = new Map(from.forklifts.map((f) => [f.id, f.pos]));
  const pairs = [[from.robot, to.robot], ...to.forklifts.map((f) => [lifts.get(f.id), f.pos])];
  const distances = pairs.map(([a, b]) => (a ? Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) : 9));
  return Math.max(...distances) === 1;
}

/** The state part of the way between two moves. */
function between(from, to, part) {
  const mix = (a, b) => [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part];
  const lifts = new Map(from.forklifts.map((f) => [f.id, f.pos]));
  return {
    ...to,
    robot: mix(from.robot, to.robot),
    forklifts: to.forklifts.map((f) => ({ ...f, pos: mix(lifts.get(f.id), f.pos) })),
  };
}

/** Every object that is not where the model expected it. */
export function findMismatches(predictedNext, state) {
  if (!predictedNext || !state) return [];
  const pairs = [[predictedNext.robot, state.robot]];
  for (const f of state.forklifts || []) {
    pairs.push([predictedNext.forklifts?.[String(f.id)], f.pos]);
  }
  return pairs
    .filter(([pred, actual]) => pred && !samePos(pred, actual))
    .map(([pred, actual]) => ({ pred, actual }));
}

function drawFloor(ctx, size, cell, colors) {
  ctx.fillStyle = colors.grid;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = colors.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < GRID_SIZE; i++) {
    const p = Math.round(i * cell) + 0.5;
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
  }
  ctx.stroke();
}

/** Chance of a forklift per cell at one step, as [row, col, chance]. */
function forkliftChances(futures, stepIdx) {
  const counts = new Map();
  for (const fut of futures) {
    const seen = new Set();
    for (const path of Object.values(fut.forklifts)) {
      if (path[stepIdx]) seen.add(path[stepIdx].join(","));
    }
    for (const key of seen) counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts].map(([key, n]) => [...key.split(",").map(Number), n / futures.length]);
}

function drawHeatmap(ctx, cell, chances) {
  ctx.fillStyle = FORK;
  for (const [r, c, chance] of chances) {
    ctx.globalAlpha = 0.12 + 0.7 * chance;
    ctx.fillRect(c * cell + 1, r * cell + 1, cell - 1, cell - 1);
  }
  ctx.globalAlpha = 1;
}

function drawHeatmapLabels(ctx, cell, chances) {
  ctx.font = labelFont(cell >= 32 ? 13 : 11);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  for (const [r, c, chance] of chances) {
    if (chance < 0.1) continue;
    ctx.fillStyle = chance >= 0.7 ? INK : "#FFFFFF";
    ctx.fillText(`${Math.round(chance * 100)}%`, (c + 0.5) * cell, (r + 1) * cell - 3);
  }
}

function drawShelves(ctx, cell, shelves, colors) {
  for (const [r, c] of shelves) {
    ctx.fillStyle = colors.shelf;
    ctx.fillRect(c * cell, r * cell, cell + 0.5, cell + 0.5);
    ctx.strokeStyle = colors.shelfDetail;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const part of [1 / 3, 2 / 3]) {
      const y = Math.round((r + part) * cell) + 0.5;
      ctx.moveTo((c + 0.12) * cell, y);
      ctx.lineTo((c + 0.88) * cell, y);
    }
    ctx.stroke();
  }
}

function drawGoal(ctx, cell, [r, c], colors) {
  const width = cell >= 32 ? 4 : 3;
  const inset = width / 2 + 1;
  ctx.strokeStyle = colors.goal;
  ctx.lineWidth = width;
  ctx.strokeRect(c * cell + inset, r * cell + inset, cell - inset * 2, cell - inset * 2);
  ctx.fillStyle = colors.goal;
  ctx.font = labelFont(Math.min(13, Math.floor(cell * 0.36)));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Goal", (c + 0.5) * cell, (r + 0.5) * cell + 0.5);
}

function drawPath(ctx, cell, points, color, width, alpha = 1, dash = []) {
  if (points.length < 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.setLineDash(dash);
  ctx.beginPath();
  for (const [r, c] of points) ctx.lineTo((c + 0.5) * cell, (r + 0.5) * cell);
  ctx.stroke();
  ctx.restore();
}

/** A forklift from above: amber body, mast line and two forks in front. */
function drawForklift(ctx, cell, { id, pos, heading }, colors, isStart) {
  ctx.save();
  ctx.translate((pos[1] + 0.5) * cell, (pos[0] + 0.5) * cell);
  if (isStart) ctx.globalAlpha = 0.4;

  // Without a known heading only the body is drawn, never a guessed direction.
  const angle = HEADING_ANGLES[heading];
  const back = angle === undefined ? 0 : -0.1 * cell;
  const half = 0.28 * cell;
  ctx.save();
  if (angle !== undefined) {
    ctx.rotate(angle);
    ctx.strokeStyle = colors.mast;
    ctx.lineWidth = Math.max(2, 0.08 * cell);
    ctx.beginPath();
    for (const y of [-0.15 * cell, 0.15 * cell]) {
      ctx.moveTo(back + half, y);
      ctx.lineTo(0.45 * cell, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = FORK;
  ctx.fillRect(back - half, -half, half * 2, half * 2);
  if (!isStart) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(back - half, -half, half * 2, half * 2);
  }
  if (angle !== undefined) {
    ctx.fillStyle = colors.mast;
    ctx.fillRect(back + half - 1, -half - 1, Math.max(2.5, 0.09 * cell), half * 2 + 2);
  }
  ctx.restore();

  if (!isStart) {
    ctx.fillStyle = INK;
    ctx.font = labelFont(cell >= 32 ? 14 : 12);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(id), Math.cos(angle || 0) * back, Math.sin(angle || 0) * back + 1);
  }
  ctx.restore();
}

function drawRobot(ctx, cell, [r, c], colors, { start = false, hit = false } = {}) {
  const x = (c + 0.5) * cell;
  const y = (r + 0.5) * cell;
  const radius = 0.36 * cell;
  ctx.save();
  if (start) ctx.globalAlpha = 0.55;
  ctx.fillStyle = hit ? colors.danger : colors.robot;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  if (hit) {
    const d = radius * 0.42;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = Math.max(2.5, 0.09 * cell);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - d, y - d);
    ctx.lineTo(x + d, y + d);
    ctx.moveTo(x + d, y - d);
    ctx.lineTo(x - d, y + d);
    ctx.stroke();
  } else {
    ctx.fillStyle = start ? colors.grid : "#FFFFFF";
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRobotRing(ctx, cell, [r, c], colors) {
  ctx.save();
  ctx.strokeStyle = colors.robot;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc((c + 0.5) * cell, (r + 0.5) * cell, 0.38 * cell, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawMismatches(ctx, cell, mismatches, colors) {
  ctx.save();
  ctx.strokeStyle = colors.danger;
  for (const { pred, actual } of mismatches) {
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(pred[1] * cell + 2, pred[0] * cell + 2, cell - 4, cell - 4);
    ctx.lineWidth = 3;
    ctx.setLineDash([]);
    ctx.strokeRect(actual[1] * cell + 1.5, actual[0] * cell + 1.5, cell - 3, cell - 3);
  }
  ctx.restore();
}

/** Heading of a forklift that moved between two cells, otherwise unknown. */
function headingBetween([r0, c0], [r1, c1]) {
  if (r1 !== r0) return r1 > r0 ? "down" : "up";
  if (c1 !== c0) return c1 > c0 ? "right" : "left";
  return undefined;
}

function drawImagined(ctx, cell, state, imagined, futureStep, colors) {
  const futures = imagined?.futures || [];
  const stepIdx = futures.length
    ? Math.max(0, Math.min(futureStep, futures[0].robot.length) - 1)
    : 0;
  const chances = forkliftChances(futures, stepIdx);

  drawHeatmap(ctx, cell, chances);
  drawShelves(ctx, cell, state.shelves || [], colors);
  drawGoal(ctx, cell, state.goal, colors);
  for (const fut of futures) {
    const stopAt =
      fut.collision_step !== null ? Math.min(stepIdx + 1, fut.collision_step + 1) : stepIdx + 1;
    for (const f of state.forklifts || []) {
      const path = fut.forklifts[String(f.id)] || [];
      drawPath(ctx, cell, [f.pos, ...path.slice(0, stopAt)], colors.forkPath, 2, 0.2);
    }
    drawPath(ctx, cell, [state.robot, ...fut.robot.slice(0, stopAt)], colors.robot, 2, 0.25);
  }
  for (const f of state.forklifts || []) drawForklift(ctx, cell, f, colors, true);
  drawRobot(ctx, cell, state.robot, colors, { start: true });
  if (futures.length) drawRobotRing(ctx, cell, futures[0].robot[stepIdx], colors);
  drawHeatmapLabels(ctx, cell, chances);
}

/** What really happened over a whole plan, up to the collision or the goal. */
function drawRealRun(ctx, cell, state, run, colors) {
  const last = run.collision_step ?? run.goal_step ?? run.robot.length - 1;
  const lifts = (state.forklifts || []).map((f) => ({
    id: f.id,
    path: [f.pos, ...(run.forklifts[String(f.id)] || []).slice(0, last + 1)],
  }));
  const robotPath = [state.robot, ...run.robot.slice(0, last + 1)];

  for (const { path } of lifts) drawPath(ctx, cell, path, colors.forkPath, 2, 1, [4, 4]);
  drawPath(ctx, cell, robotPath, colors.robot, 3);
  for (const { id, path } of lifts) {
    const pos = path[path.length - 1];
    const heading = path.length > 1 ? headingBetween(path[path.length - 2], pos) : undefined;
    drawForklift(ctx, cell, { id, pos, heading }, colors);
  }
  drawRobot(ctx, cell, robotPath[robotPath.length - 1], colors, {
    hit: run.collision_step !== null,
  });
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
  collided = false,
  onCellClick = null,
  children = null,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const shownRef = useRef(null); // the last real state on the canvas
  const size = useWidth(wrapRef);
  const [fontsReady, setFontsReady] = useState(false);
  const isNight = mode === "imagination" || mode === "counterfactual-pred";

  useEffect(() => {
    let live = true;
    fontsLoaded.then(() => live && setFontsReady(true));
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !state || !size || !fontsReady) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = isNight ? NIGHT : DAY;
    const cell = size / GRID_SIZE;
    if (isNight) {
      drawFloor(ctx, size, cell, colors);
      drawImagined(ctx, cell, state, imagined, futureStep, colors);
      return;
    }

    function drawReal(shown, done) {
      drawFloor(ctx, size, cell, colors);
      drawShelves(ctx, cell, state.shelves || [], colors);
      drawGoal(ctx, cell, state.goal, colors);
      if (actualRun) {
        drawRealRun(ctx, cell, state, actualRun, colors);
        return;
      }
      for (const f of shown.forklifts || []) drawForklift(ctx, cell, f, colors);
      drawRobot(ctx, cell, shown.robot, colors, { hit: done && collided });
      if (done) drawMismatches(ctx, cell, findMismatches(predictedNext, state), colors);
    }

    const from = shownRef.current;
    shownRef.current = state;
    if (actualRun || reducedMotion.matches || !isOneMove(from, state)) {
      drawReal(state, true);
      return;
    }

    const start = performance.now();
    let frame;
    function tick(now) {
      const part = Math.min(1, Math.max(0, now - start) / MOVE_MS);
      if (part === 1) {
        drawReal(state, true);
        return;
      }
      drawReal(between(from, state, 1 - (1 - part) ** 2), false);
      frame = requestAnimationFrame(tick);
    }
    tick(start);
    return () => cancelAnimationFrame(frame);
  }, [state, isNight, imagined, futureStep, predictedNext, actualRun, collided, size, fontsReady]);

  function handleClick(e) {
    if (!onCellClick || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * GRID_SIZE);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * GRID_SIZE);
    if (row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE) {
      onCellClick(row, col);
    }
  }

  return (
    <section className={isNight ? "half night" : "half day"}>
      <div className="section-head">
        <h2>{title}</h2>
        {subtitle && <span className="small">{subtitle}</span>}
      </div>
      <div ref={wrapRef} className="floor">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${title} warehouse floor. ${subtitle || ""}`}
          className={onCellClick ? "clickable" : ""}
          onClick={handleClick}
        />
      </div>
      {children}
    </section>
  );
}
