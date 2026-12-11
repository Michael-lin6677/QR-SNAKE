import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { solveMaze } from "../maze/paths";
import { extractGridFromImage, type RgbaImage } from "./extractGrid";

function renderQr(text: string, scale: number): { image: RgbaImage; dark: boolean[][] } {
  const qr = QRCode.create(text);
  const size = qr.modules.size;
  const quiet = 4;
  const dim = (size + quiet * 2) * scale;
  const data = new Uint8ClampedArray(dim * dim * 4);
  data.fill(255);
  const dark = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const on = Boolean(qr.modules.get(row, col));
      dark[row][col] = on;
      if (!on) continue;
      for (let y = 0; y < scale; y++) {
        for (let x = 0; x < scale; x++) {
          const px = (col + quiet) * scale + x;
          const py = (row + quiet) * scale + y;
          const index = (py * dim + px) * 4;
          data[index] = 0;
          data[index + 1] = 0;
          data[index + 2] = 0;
          data[index + 3] = 255;
        }
      }
    }
  }

  return { image: { data, width: dim, height: dim }, dark };
}

function mismatches(actual: boolean[][], expected: boolean[][]): number {
  let count = 0;
  for (let row = 0; row < expected.length; row++) {
    for (let col = 0; col < expected.length; col++) {
      if (actual[row][col] !== expected[row][col]) count++;
    }
  }
  return count;
}

describe("extractGridFromImage", () => {
  it("extracts a module grid that matches a clean QR code", () => {
    const { image, dark } = renderQr("snake", 8);
    const grid = extractGridFromImage(image);
    expect(grid.walls.length).toBe(dark.length);
    expect(mismatches(grid.walls, dark)).toBe(0);
  });

  it("still matches after a large image is scaled down for detection", () => {
    const { image, dark } = renderQr("snake-maze-downsample", 56);
    expect(Math.max(image.width, image.height)).toBeGreaterThan(1200);
    const grid = extractGridFromImage(image);
    expect(mismatches(grid.walls, dark)).toBe(0);
  });

  it("lists maze routes from longest to shortest", () => {
    const { image } = renderQr("snake", 8);
    const solved = solveMaze(extractGridFromImage(image).walls);
    expect(solved.paths.length).toBeGreaterThan(0);
    for (let index = 1; index < solved.paths.length; index++) {
      expect(solved.paths[index].length).toBeLessThanOrEqual(solved.paths[index - 1].length);
    }
  });
});
