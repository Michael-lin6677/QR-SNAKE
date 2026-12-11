import jsQR from "jsqr";

export type RgbaImage = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

export type QrGrid = {
  walls: boolean[][];
};

type Point2 = { x: number; y: number };

const FINDER = [
  "1111111",
  "1000001",
  "1011101",
  "1011101",
  "1011101",
  "1000001",
  "1111111",
];

const UNREADABLE = "Couldn't read that QR code";

export function extractGridFromImage(image: RgbaImage): QrGrid {
  const { image: detectedOn, scale } = downsample(image, 1200);
  const result = jsQR(detectedOn.data, detectedOn.width, detectedOn.height, {
    inversionAttempts: "attemptBoth",
  });
  if (!result) throw new Error(UNREADABLE);

  const size = 17 + result.version * 4;
  const location = result.location;
  const corners = [
    location.topLeftCorner,
    location.topRightCorner,
    location.bottomRightCorner,
    location.bottomLeftCorner,
  ].map((corner) => toOriginal(corner, scale));

  const homography = solveHomography(
    [
      { x: 0, y: 0 },
      { x: size, y: 0 },
      { x: size, y: size },
      { x: 0, y: size },
    ],
    corners,
  );

  const luma = sampleLuma(image, homography, size);
  const walls = chooseWalls(luma, size);
  return { walls };
}

export async function extractGridFromFile(file: File): Promise<QrGrid> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(UNREADABLE);
  }

  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error(UNREADABLE);
    context.drawImage(bitmap, 0, 0);
    const image = context.getImageData(0, 0, bitmap.width, bitmap.height);
    return extractGridFromImage(image);
  } finally {
    bitmap.close();
  }
}

function toOriginal(point: Point2, scale: number): Point2 {
  return {
    x: (point.x + 0.5) / scale - 0.5,
    y: (point.y + 0.5) / scale - 0.5,
  };
}

function downsample(image: RgbaImage, maxDim: number): { image: RgbaImage; scale: number } {
  const longest = Math.max(image.width, image.height);
  if (longest <= maxDim) return { image, scale: 1 };

  const scale = maxDim / longest;
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const luma = bilinear(image, (x + 0.5) / scale - 0.5, (y + 0.5) / scale - 0.5);
      const index = (y * width + x) * 4;
      const value = Math.round(luma);
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 255;
    }
  }
  return { image: { data, width, height }, scale };
}

function bilinear(image: RgbaImage, x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(Math.max(x0 + 1, 0), image.width - 1);
  const y1 = Math.min(Math.max(y0 + 1, 0), image.height - 1);
  const dx = x - x0;
  const dy = y - y0;
  const at = (px: number, py: number) => {
    const cx = Math.max(0, Math.min(image.width - 1, px));
    const cy = Math.max(0, Math.min(image.height - 1, py));
    const index = (cy * image.width + cx) * 4;
    return 0.299 * image.data[index] + 0.587 * image.data[index + 1] + 0.114 * image.data[index + 2];
  };
  const top = at(x0, y0) * (1 - dx) + at(x1, y0) * dx;
  const bottom = at(x0, y1) * (1 - dx) + at(x1, y1) * dx;
  return top * (1 - dy) + bottom * dy;
}

function solveHomography(src: Point2[], dst: Point2[]): number[] {
  const matrix: number[][] = [];
  const rhs: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    matrix.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    rhs.push(u);
    matrix.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    rhs.push(v);
  }

  const size = 8;
  for (let col = 0; col < size; col++) {
    let pivot = col;
    for (let row = col + 1; row < size; row++) {
      if (Math.abs(matrix[row][col]) > Math.abs(matrix[pivot][col])) pivot = row;
    }
    [matrix[col], matrix[pivot]] = [matrix[pivot], matrix[col]];
    [rhs[col], rhs[pivot]] = [rhs[pivot], rhs[col]];
    const divisor = matrix[col][col];
    if (Math.abs(divisor) < 1e-8) throw new Error(UNREADABLE);
    for (let row = 0; row < size; row++) {
      if (row === col) continue;
      const factor = matrix[row][col] / divisor;
      for (let k = col; k < size; k++) matrix[row][k] -= factor * matrix[col][k];
      rhs[row] -= factor * rhs[col];
    }
  }

  const h = rhs.map((value, index) => value / matrix[index][index]);
  h.push(1);
  return h;
}

function applyHomography(h: number[], x: number, y: number): Point2 {
  const w = h[6] * x + h[7] * y + h[8];
  return {
    x: (h[0] * x + h[1] * y + h[2]) / w,
    y: (h[3] * x + h[4] * y + h[5]) / w,
  };
}

function sampleLuma(image: RgbaImage, homography: number[], size: number): number[][] {
  const luma: number[][] = [];
  for (let row = 0; row < size; row++) {
    const line: number[] = [];
    for (let col = 0; col < size; col++) {
      let sum = 0;
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 3; i++) {
          const x = col + 0.3 + (0.4 * (i + 0.5)) / 3;
          const y = row + 0.3 + (0.4 * (j + 0.5)) / 3;
          const point = applyHomography(homography, x, y);
          sum += bilinear(image, point.x, point.y);
        }
      }
      line.push(sum / 9);
    }
    luma.push(line);
  }
  return luma;
}

function chooseWalls(luma: number[][], size: number): boolean[][] {
  const flat = luma.flat();
  const otsuThreshold = otsu(flat);
  let bestScore = -1;
  let best: boolean[][] | null = null;

  for (const darkIsWall of [true, false]) {
    const thresholds = new Set<number>([otsuThreshold]);
    for (let value = 40; value <= 220; value += 15) thresholds.add(value);
    for (const threshold of thresholds) {
      const walls = luma.map((row) => row.map((value) => (darkIsWall ? value < threshold : value >= threshold)));
      const score = finderScore(walls, size);
      if (score > bestScore) {
        bestScore = score;
        best = walls;
      }
    }
  }

  if (!best || bestScore < 0.75) throw new Error(UNREADABLE);
  return best;
}

function finderScore(walls: boolean[][], size: number): number {
  if (size < 21) return 0;
  const origins = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ];
  let matched = 0;
  let total = 0;
  for (const [row0, col0] of origins) {
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 7; col++) {
        const expectWall = FINDER[row][col] === "1";
        if (walls[row0 + row][col0 + col] === expectWall) matched++;
        total++;
      }
    }
  }
  return matched / total;
}

function otsu(values: number[]): number {
  const hist = Array<number>(256).fill(0);
  for (const value of values) hist[Math.max(0, Math.min(255, Math.round(value)))]++;
  const total = values.length;
  let sum = 0;
  for (let tone = 0; tone < 256; tone++) sum += tone * hist[tone];

  let backgroundWeight = 0;
  let backgroundSum = 0;
  let best = 0;
  let threshold = 128;
  for (let tone = 0; tone < 256; tone++) {
    backgroundWeight += hist[tone];
    if (backgroundWeight === 0) continue;
    const foregroundWeight = total - backgroundWeight;
    if (foregroundWeight === 0) break;
    backgroundSum += tone * hist[tone];
    const backgroundMean = backgroundSum / backgroundWeight;
    const foregroundMean = (sum - backgroundSum) / foregroundWeight;
    const between = backgroundWeight * foregroundWeight * (backgroundMean - foregroundMean) ** 2;
    if (between > best) {
      best = between;
      threshold = tone;
    }
  }
  return threshold;
}
