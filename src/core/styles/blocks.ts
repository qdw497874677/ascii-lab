import type { BlockStyle, GlobalSettings } from '../types';
import { gridStats, type Cell, type Field } from '../field';
import { rect, type Group, type Part } from '../geometry';
import { css, hexToRgb, mixRgb } from '../color';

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

type RGB = [number, number, number];

interface Sample {
  r: number;
  g: number;
  b: number;
  w: number;
  cell: Cell;
}

/** Median-cut palette in RGB space, weighted by coverage. */
export function medianCut(samples: Sample[], k: number): RGB[] {
  if (!samples.length) return [];
  const channel = (i: number, ch: 0 | 1 | 2) => (ch === 0 ? samples[i].r : ch === 1 ? samples[i].g : samples[i].b);
  let boxes: number[][] = [samples.map((_, i) => i)];

  while (boxes.length < k) {
    let best = -1;
    let bestScore = -1;
    let bestCh: 0 | 1 | 2 = 0;
    for (let bi = 0; bi < boxes.length; bi++) {
      const box = boxes[bi];
      if (box.length < 2) continue;
      for (let ch = 0 as 0 | 1 | 2; ch < 3; ch = (ch + 1) as 0 | 1 | 2) {
        let min = 255;
        let max = 0;
        for (const i of box) {
          const v = channel(i, ch);
          if (v < min) min = v;
          if (v > max) max = v;
        }
        const score = (max - min) * Math.cbrt(box.length);
        if (score > bestScore) {
          bestScore = score;
          best = bi;
          bestCh = ch;
        }
      }
    }
    if (best < 0) break;
    const box = boxes[best];
    box.sort((a, b) => channel(a, bestCh) - channel(b, bestCh));
    const mid = box.length >> 1;
    boxes.splice(best, 1, box.slice(0, mid), box.slice(mid));
  }

  return boxes.map((box) => {
    let r = 0;
    let g = 0;
    let b = 0;
    let w = 0;
    for (const i of box) {
      const s = samples[i];
      r += s.r * s.w;
      g += s.g * s.w;
      b += s.b * s.w;
      w += s.w;
    }
    return w > 0 ? [r / w, g / w, b / w] : [0, 0, 0];
  });
}

/** 05 — quantized pixel blocks with optional ordered dithering. */
export function renderBlocks(f: Field, g: GlobalSettings, s: BlockStyle): Group[] {
  if (!s.enabled) return [];
  const grid = gridStats(f, s.cols, 1);
  const samples: Sample[] = [];
  for (const cell of grid.cells) {
    if (cell.cov < 0.16) continue;
    samples.push({ r: cell.r, g: cell.g, b: cell.b, w: cell.cov, cell });
  }
  if (!samples.length) return [];

  if (s.colorMode === 'mono') {
    const parts = samples.map((smp) => rect(smp.cell.x, smp.cell.y, smp.cell.w, smp.cell.h));
    return [{ paint: { fill: g.ink }, parts }];
  }

  if (s.colorMode === 'gradient') {
    const a = hexToRgb(g.gradA);
    const b = hexToRgb(g.gradB);
    const groups = new Map<string, Part[]>();
    for (const smp of samples) {
      const color = css(mixRgb(a, b, 1 - smp.cell.lum));
      let list = groups.get(color);
      if (!list) groups.set(color, (list = []));
      list.push(rect(smp.cell.x, smp.cell.y, smp.cell.w, smp.cell.h));
    }
    return [...groups].map(([color, parts]) => ({ paint: { fill: color }, parts }));
  }

  const palette = medianCut(samples, Math.max(2, Math.round(s.palette)));
  if (!palette.length) return [];
  const groups = new Map<string, Part[]>();

  for (let i = 0; i < samples.length; i++) {
    const smp = samples[i];
    let i1 = 0;
    let d1 = Infinity;
    let i2 = 0;
    let d2 = Infinity;
    for (let p = 0; p < palette.length; p++) {
      const c = palette[p];
      const dist = (smp.r - c[0]) ** 2 + (smp.g - c[1]) ** 2 + (smp.b - c[2]) ** 2;
      if (dist < d1) {
        d2 = d1;
        i2 = i1;
        d1 = dist;
        i1 = p;
      } else if (dist < d2) {
        d2 = dist;
        i2 = p;
      }
    }
    let chosen = i1;
    if (s.dither && palette.length > 1 && d2 > 0) {
      const thr = (BAYER[Math.floor(smp.cell.y / smp.cell.h) & 7][Math.floor(smp.cell.x / smp.cell.w) & 7] + 0.5) / 64;
      const t = Math.sqrt(d1) / (Math.sqrt(d1) + Math.sqrt(d2));
      if (thr < t) chosen = i2;
    }
    const color = css(palette[chosen]);
    let list = groups.get(color);
    if (!list) groups.set(color, (list = []));
    list.push(rect(smp.cell.x, smp.cell.y, smp.cell.w + 0.15, smp.cell.h + 0.15));
  }

  return [...groups].map(([color, parts]) => ({ paint: { fill: color }, parts }));
}
