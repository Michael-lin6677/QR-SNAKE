import { describe, expect, it } from "vitest";
import { solveMaze, type Point } from "./paths";

function wallsFrom(rows: string[]): boolean[][] {
  return rows.map((row) => [...row].map((cell) => cell === "#"));
}

function inside(point: Point, size: number): boolean {
  return point.row >= 0 && point.col >= 0 && point.row < size && point.col < size;
}

function shortestDist(walls: boolean[][], start: Point, goal: Point): number {
  const size = walls.length;
  const dist = Array.from({ length: size }, () => Array(size).fill(-1));
  const queue = [start];
  dist[start.row][start.col] = 0;
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (current.row === goal.row && current.col === goal.col) return dist[current.row][current.col];
    for (const [dRow, dCol] of dirs) {
      const row = current.row + dRow;
      const col = current.col + dCol;
      if (row < 0 || col < 0 || row >= size || col >= size) continue;
      if (walls[row][col] || dist[row][col] !== -1) continue;
      dist[row][col] = dist[current.row][current.col] + 1;
      queue.push({ row, col });
    }
  }
  return -1;
}

describe("solveMaze", () => {
  it("marks white cells that cannot reach the border", () => {
    const walls = wallsFrom(["#######", "#.#...#", "#.###.#", "#...#..", "#######", "#######", "#######"]);
    const solved = solveMaze(walls);

    for (const cell of [
      [1, 1],
      [2, 1],
      [3, 1],
      [3, 2],
      [3, 3],
    ]) {
      expect(solved.dead[cell[0]][cell[1]]).toBe(true);
    }
    for (const cell of [
      [1, 3],
      [1, 4],
      [1, 5],
      [2, 5],
      [3, 5],
      [3, 6],
    ]) {
      expect(solved.dead[cell[0]][cell[1]]).toBe(false);
    }
    for (let row = 0; row < walls.length; row++) {
      for (let col = 0; col < walls.length; col++) {
        if (walls[row][col]) expect(solved.dead[row][col]).toBe(false);
      }
    }
  });

  it("orders routes from longest to shortest without retracing", () => {
    const walls = wallsFrom([
      "#.#.#.#",
      "#.#.#.#",
      "#.....#",
      "#######",
      "#######",
      "#######",
      "#######",
    ]);
    const solved = solveMaze(walls);
    const spans = solved.paths.map((path) => path.length - 2);

    expect(spans).toEqual([8, 6, 6]);
    expect(solved.paths[0][0]).toEqual({ row: 0, col: 1 });
    expect(solved.paths[0][solved.paths[0].length - 2]).toEqual({ row: 0, col: 5 });

    const signatures = new Set<string>();
    for (const path of solved.paths) {
      const seen = new Set<string>();
      const cells: string[] = [];
      for (const point of path) {
        if (!inside(point, solved.size)) continue;
        const key = `${point.row},${point.col}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
        cells.push(key);
      }
      const forward = cells.join(">");
      const backward = [...cells].reverse().join(">");
      const signature = forward < backward ? forward : backward;
      expect(signatures.has(signature)).toBe(false);
      signatures.add(signature);
    }
  });

  it("starts at one edge opening and leaves through the other", () => {
    const walls = wallsFrom(["#.#.#", "#.#.#", "#...#", "#####", "#####"]);
    const solved = solveMaze(walls);

    expect(solved.start).toEqual({ row: 0, col: 1 });
    expect(solved.paths).toHaveLength(1);
    expect(solved.paths[0][0]).toEqual({ row: 0, col: 1 });
    expect(solved.paths[0][solved.paths[0].length - 2]).toEqual({ row: 0, col: 3 });
  });

  it("matches the shortest distance to the exit", () => {
    const walls = wallsFrom(["#.#.#", "#.#.#", "#...#", "#####", "#####"]);
    const solved = solveMaze(walls);

    for (const path of solved.paths) {
      const exit = path[path.length - 2];
      const outside = path[path.length - 1];
      expect(inside(exit, solved.size)).toBe(true);
      expect(inside(outside, solved.size)).toBe(false);
      expect(Math.abs(outside.row - exit.row) + Math.abs(outside.col - exit.col)).toBe(1);

      for (let index = 1; index < path.length - 1; index++) {
        const prev = path[index - 1];
        const current = path[index];
        expect(Math.abs(current.row - prev.row) + Math.abs(current.col - prev.col)).toBe(1);
        expect(walls[current.row][current.col]).toBe(false);
      }

      expect(path.length - 2).toBe(shortestDist(walls, solved.start, exit));
    }
  });
});
