import type { Point, SolvedMaze } from "../maze/paths";

const SPEED = 6.5;
const FADE_CELLS = 1.15;
const PAUSE_MS = 560;

export function mountMaze(canvas: HTMLCanvasElement, maze: SolvedMaze): () => void {
  if (maze.paths.length === 0) {
    paint(canvas, maze, [], -1);
    return () => {};
  }

  let frame = 0;
  let stopped = false;
  let pathIndex = 0;
  let progress = 0;
  let pauseLeft = 0;
  let last = performance.now();

  const tick = (now: number) => {
    if (stopped) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const path = maze.paths[pathIndex];
    const span = Math.max(path.length - 1, 1);

    if (pauseLeft > 0) {
      pauseLeft -= dt * 1000;
      if (pauseLeft <= 0) {
        pauseLeft = 0;
        pathIndex = (pathIndex + 1) % maze.paths.length;
        progress = 0;
      }
    } else {
      progress += dt * SPEED;
      if (progress >= span + FADE_CELLS) {
        progress = span + FADE_CELLS;
        pauseLeft = PAUSE_MS;
      }
    }

    paint(canvas, maze, path, pauseLeft > 0 ? -1 : progress);
    frame = requestAnimationFrame(tick);
  };

  frame = requestAnimationFrame(tick);
  return () => {
    stopped = true;
    cancelAnimationFrame(frame);
  };
}

function paint(canvas: HTMLCanvasElement, maze: SolvedMaze, path: Point[], progress: number) {
  const css = canvas.clientWidth || 600;
  const dpr = window.devicePixelRatio || 1;
  const pixels = Math.max(1, Math.round(css * dpr));
  if (canvas.width !== pixels || canvas.height !== pixels) {
    canvas.width = pixels;
    canvas.height = pixels;
  }

  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, css, css);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, css, css);

  const margin = 1;
  const cell = css / (maze.size + margin * 2);
  const origin = margin * cell;
  const inset = cell * 0.07;

  for (let row = 0; row < maze.size; row++) {
    for (let col = 0; col < maze.size; col++) {
      const x = origin + col * cell;
      const y = origin + row * cell;
      if (maze.walls[row][col]) {
        context.fillStyle = "#111";
        context.fillRect(x + inset, y + inset, cell - inset * 2, cell - inset * 2);
      } else if (maze.dead[row][col]) {
        drawHatch(context, x, y, cell);
      }
    }
  }

  if (progress < 0) return;

  const span = Math.max(path.length - 1, 1);
  const alpha = progress <= span ? 1 : Math.max(0, 1 - (progress - span) / FADE_CELLS);
  const gap = Math.min(0.4, span / 5);
  context.save();
  context.globalAlpha = alpha;
  for (let index = 6; index >= 0; index--) {
    const distance = progress - index * gap;
    if (distance < 0) continue;
    const point = pointAt(path, distance);
    const radius = cell * (index === 0 ? 0.42 : 0.32 * (1 - index * 0.03));
    const px = origin + (point.col + 0.5) * cell;
    const py = origin + (point.row + 0.5) * cell;
    if (index === 0) drawHead(context, px, py, point.angle, radius);
    else drawBody(context, px, py, radius);
  }
  context.restore();
}

function drawHatch(context: CanvasRenderingContext2D, x: number, y: number, cell: number) {
  context.save();
  context.beginPath();
  context.rect(x, y, cell, cell);
  context.clip();
  context.strokeStyle = "rgba(176, 92, 92, 0.16)";
  context.lineWidth = 1;
  context.beginPath();
  const step = Math.max(3, cell * 0.45);
  for (let offset = -cell; offset < cell * 2; offset += step) {
    context.moveTo(x + offset, y);
    context.lineTo(x + offset - cell, y + cell);
  }
  context.stroke();
  context.restore();
}

function drawBody(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = "#3aaa4e";
  context.fill();
}

function drawHead(context: CanvasRenderingContext2D, x: number, y: number, angle: number, radius: number) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fillStyle = "#2f9e44";
  context.fill();
  context.lineWidth = Math.max(1, radius * 0.14);
  context.strokeStyle = "#fff";
  context.stroke();

  const forwardX = Math.cos(angle);
  const forwardY = Math.sin(angle);
  const sideX = -forwardY;
  const sideY = forwardX;
  const eyeRadius = radius * 0.22;
  for (const side of [-1, 1]) {
    const eyeX = x + forwardX * radius * 0.28 + sideX * radius * 0.36 * side;
    const eyeY = y + forwardY * radius * 0.28 + sideY * radius * 0.36 * side;
    context.beginPath();
    context.arc(eyeX, eyeY, eyeRadius, 0, Math.PI * 2);
    context.fillStyle = "#fff";
    context.fill();
    context.beginPath();
    context.arc(eyeX + forwardX * eyeRadius * 0.35, eyeY + forwardY * eyeRadius * 0.35, eyeRadius * 0.48, 0, Math.PI * 2);
    context.fillStyle = "#1a1a1a";
    context.fill();
  }
}

function pointAt(path: Point[], distance: number): { col: number; row: number; angle: number } {
  const last = path.length - 1;
  if (last <= 0) return { col: path[0].col, row: path[0].row, angle: -Math.PI / 2 };
  if (distance >= last) {
    const prev = path[last - 1];
    const end = path[last];
    const dCol = end.col - prev.col;
    const dRow = end.row - prev.row;
    const length = Math.hypot(dCol, dRow) || 1;
    const extra = distance - last;
    return {
      col: end.col + (dCol / length) * extra,
      row: end.row + (dRow / length) * extra,
      angle: Math.atan2(dRow, dCol),
    };
  }
  const index = Math.min(Math.floor(distance), last - 1);
  const t = distance - index;
  const from = path[index];
  const to = path[index + 1];
  return {
    col: from.col + (to.col - from.col) * t,
    row: from.row + (to.row - from.row) * t,
    angle: Math.atan2(to.row - from.row, to.col - from.col),
  };
}
