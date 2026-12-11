import { clusterExits, neighbors, outward, perimeterRing, type Gate, type Point } from "./exits";

export type { Point } from "./exits";

export type SolvedMaze = {
  size: number;
  walls: boolean[][];
  dead: boolean[][];
  start: Point;
  paths: Point[][];
};

export function solveMaze(walls: boolean[][]): SolvedMaze {
  const size = walls.length;
  if (size === 0 || walls.some((row) => row.length !== size)) {
    throw new Error("No way out");
  }

  const ring = perimeterRing(size);
  const gates = clusterExits(ring, walls);
  if (gates.length === 0) throw new Error("No way out");

  const exitField = distancesFrom(walls, gates.flatMap((gate) => gate.cells));
  const dead = walls.map((row, rowIndex) =>
    row.map((wall, colIndex) => !wall && exitField.dist[rowIndex][colIndex] < 0),
  );

  const paths = exitRoutes(walls, gates, size);
  return { size, walls, dead, start: paths[0]?.[0] ?? gates[0].cells[0], paths };
}

function exitRoutes(walls: boolean[][], gates: Gate[], size: number): Point[][] {
  const routes: { dist: number; path: Point[] }[] = [];
  for (let from = 0; from < gates.length; from++) {
    const field = distancesFrom(walls, gates[from].cells);
    for (let to = from + 1; to < gates.length; to++) {
      const goal = nearest(field, gates[to]);
      if (!goal) continue;
      routes.push({ dist: goal.dist, path: pathOut(field, goal.cell, size) });
    }
  }
  routes.sort((a, b) => b.dist - a.dist);
  return routes.map((route) => route.path);
}

function nearest(field: { dist: number[][] }, gate: Gate): { cell: Point; dist: number } | null {
  let best: Point | null = null;
  let bestDist = Infinity;
  for (const cell of gate.cells) {
    const dist = field.dist[cell.row][cell.col];
    if (dist > 0 && dist < bestDist) {
      bestDist = dist;
      best = cell;
    }
  }
  if (!best) return null;
  return { cell: best, dist: bestDist };
}

function pathOut(field: { parent: (Point | null)[][] }, goal: Point, size: number): Point[] {
  const path = reconstruct(field.parent, goal);
  path.push(outward(goal, size));
  return path;
}

function distancesFrom(
  walls: boolean[][],
  sources: Point[],
): { dist: number[][]; parent: (Point | null)[][] } {
  const size = walls.length;
  const dist = Array.from({ length: size }, () => Array<number>(size).fill(-1));
  const parent = Array.from({ length: size }, () => Array<Point | null>(size).fill(null));
  const queue: Point[] = [];

  for (const source of sources) {
    if (walls[source.row]?.[source.col]) continue;
    if (dist[source.row][source.col] !== -1) continue;
    dist[source.row][source.col] = 0;
    queue.push(source);
  }

  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const nextDist = dist[current.row][current.col] + 1;
    for (const next of neighbors(current, size)) {
      if (walls[next.row][next.col] || dist[next.row][next.col] !== -1) continue;
      dist[next.row][next.col] = nextDist;
      parent[next.row][next.col] = current;
      queue.push(next);
    }
  }

  return { dist, parent };
}

function reconstruct(parent: (Point | null)[][], goal: Point): Point[] {
  const path: Point[] = [];
  let current: Point | null = goal;
  const guard = parent.length * parent.length + 2;
  for (let step = 0; step < guard && current; step++) {
    path.push(current);
    current = parent[current.row][current.col];
  }
  if (!path.length) throw new Error("No way out");
  path.reverse();
  return path;
}
