export type Point = { row: number; col: number };

export type Gate = {
  cells: Point[];
  ringIndex: number;
};

const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
] as const;

export function perimeterRing(size: number): Point[] {
  const ring: Point[] = [];
  for (let col = 0; col < size - 1; col++) ring.push({ row: 0, col });
  for (let row = 0; row < size - 1; row++) ring.push({ row, col: size - 1 });
  for (let col = size - 1; col > 0; col--) ring.push({ row: size - 1, col });
  for (let row = size - 1; row > 0; row--) ring.push({ row, col: 0 });
  return ring;
}

export function clusterExits(ring: Point[], walls: boolean[][]): Gate[] {
  const open = ring.map((cell) => !walls[cell.row][cell.col]);
  const length = ring.length;
  if (length === 0 || open.every((flag) => !flag)) return [];
  if (open.every(Boolean)) return [{ cells: ring.slice(), ringIndex: 0 }];

  const start = open.findIndex((flag) => !flag);
  const gates: Gate[] = [];
  let index = 0;
  while (index < length) {
    if (!open[(start + 1 + index) % length]) {
      index++;
      continue;
    }
    const runStart = index;
    const cells: Point[] = [];
    while (index < length && open[(start + 1 + index) % length]) {
      cells.push(ring[(start + 1 + index) % length]);
      index++;
    }
    const midOffset = runStart + Math.floor((cells.length - 1) / 2);
    gates.push({ cells, ringIndex: (start + 1 + midOffset) % length });
  }
  return gates;
}

export function outward(cell: Point, size: number): Point {
  const onTop = cell.row === 0;
  const onBottom = cell.row === size - 1;
  const onLeft = cell.col === 0;
  const onRight = cell.col === size - 1;
  if (onTop && onLeft) return { row: -1, col: cell.col };
  if (onTop && onRight) return { row: cell.row, col: size };
  if (onBottom && onRight) return { row: size, col: cell.col };
  if (onBottom && onLeft) return { row: cell.row, col: -1 };
  if (onTop) return { row: -1, col: cell.col };
  if (onBottom) return { row: size, col: cell.col };
  if (onLeft) return { row: cell.row, col: -1 };
  if (onRight) return { row: cell.row, col: size };
  return { row: cell.row, col: cell.col };
}

export function neighbors(cell: Point, size: number): Point[] {
  const found: Point[] = [];
  for (const [dRow, dCol] of DIRS) {
    const row = cell.row + dRow;
    const col = cell.col + dCol;
    if (row >= 0 && col >= 0 && row < size && col < size) found.push({ row, col });
  }
  return found;
}
