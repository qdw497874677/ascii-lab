import type { GlobalSettings, HalftoneStyle } from '../types';
import { gridStats, type Field } from '../field';
import { circle, rect, rotatedRect, type Group, type Part } from '../geometry';
import { colorForCell } from '../color';

const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

/** 04 — ordered-dither halftone grid of dots, squares or lines. */
export function renderHalftone(f: Field, g: GlobalSettings, s: HalftoneStyle): Group[] {
  if (!s.enabled) return [];
  const grid = gridStats(f, g.cols, 0.86);
  const levels = s.dither ? 6 : 24;
  const groups = new Map<string, Part[]>();

  for (let i = 0; i < grid.cells.length; i++) {
    const cell = grid.cells[i];
    if (cell.cov < 0.12) continue;
    const d = 1 - cell.lum;
    if (d < 0.03) continue;
    const cx = i % grid.cols;
    const cy = Math.floor(i / grid.cols);
    let v = d * (levels - 1);
    if (s.dither) v += (BAYER[cy & 7][cx & 7] + 0.5) / 64 - 0.5;
    const q = Math.max(0, Math.min(levels - 1, Math.round(v)));
    const size = q / (levels - 1);
    if (size < 0.04) continue;

    const r = size * grid.cellW * 0.5 * s.scale;
    const x = cell.x + cell.w / 2;
    const y = cell.y + cell.h / 2;
    let part: Part;
    if (s.shape === 'square') part = rect(x - r, y - r, r * 2, r * 2);
    else if (s.shape === 'line') part = rotatedRect(x, y, r * 2.4, Math.max(0.12, r * 0.5), -Math.PI / 4);
    else part = circle(x, y, r, 12);

    const color = colorForCell(cell, g, s.colorMode);
    let list = groups.get(color);
    if (!list) groups.set(color, (list = []));
    list.push(part);
  }

  const out: Group[] = [];
  for (const [color, parts] of groups) out.push({ paint: { fill: color }, parts });
  return out;
}
