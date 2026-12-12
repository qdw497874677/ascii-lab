import type { ContourStyle, GlobalSettings } from '../types';
import { blurField, downsample, type Field } from '../field';
import { chaikin, simplify, type Group, type Paint, type Part } from '../geometry';
import { css, mixRgb, hexToRgb } from '../color';

interface Seg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

/** Marching squares: extract iso-contour segments from a scalar field. */
export function marchingSquares(lum: Float32Array, w: number, h: number, level: number): Seg[] {
  const segs: Seg[] = [];
  /** Fraction of the edge where the level is crossed; falls back to the midpoint on a flat edge. */
  const frac = (a: number, b: number) => {
    const den = b - a;
    if (den === 0) return 0.5;
    const t = (level - a) / den;
    return t < 0 ? 0 : t > 1 ? 1 : t;
  };
  const edge = {
    top: (x: number, y: number, v0: number, v1: number): [number, number] => [x + frac(v0, v1), y],
    right: (x: number, y: number, v1: number, v2: number): [number, number] => [x + 1, y + frac(v1, v2)],
    bottom: (x: number, y: number, v3: number, v2: number): [number, number] => [x + frac(v3, v2), y + 1],
    left: (x: number, y: number, v0: number, v3: number): [number, number] => [x, y + frac(v0, v3)],
  };
  const push = (a: [number, number], b: [number, number]) => segs.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1] });

  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      const v0 = lum[i];
      const v1 = lum[i + 1];
      const v2 = lum[i + w + 1];
      const v3 = lum[i + w];
      let idx = 0;
      if (v0 > level) idx |= 8;
      if (v1 > level) idx |= 4;
      if (v2 > level) idx |= 2;
      if (v3 > level) idx |= 1;
      if (idx === 0 || idx === 15) continue;

      switch (idx) {
        case 1:
          push(edge.left(x, y, v0, v3), edge.bottom(x, y, v3, v2));
          break;
        case 2:
          push(edge.bottom(x, y, v3, v2), edge.right(x, y, v1, v2));
          break;
        case 3:
          push(edge.left(x, y, v0, v3), edge.right(x, y, v1, v2));
          break;
        case 4:
          push(edge.right(x, y, v1, v2), edge.top(x, y, v0, v1));
          break;
        case 5: {
          const center = (v0 + v1 + v2 + v3) / 4;
          if (center > level) {
            push(edge.top(x, y, v0, v1), edge.right(x, y, v1, v2));
            push(edge.left(x, y, v0, v3), edge.bottom(x, y, v3, v2));
          } else {
            push(edge.left(x, y, v0, v3), edge.top(x, y, v0, v1));
            push(edge.right(x, y, v1, v2), edge.bottom(x, y, v3, v2));
          }
          break;
        }
        case 6:
          push(edge.bottom(x, y, v3, v2), edge.top(x, y, v0, v1));
          break;
        case 7:
          push(edge.left(x, y, v0, v3), edge.top(x, y, v0, v1));
          break;
        case 8:
          push(edge.top(x, y, v0, v1), edge.left(x, y, v0, v3));
          break;
        case 9:
          push(edge.top(x, y, v0, v1), edge.bottom(x, y, v3, v2));
          break;
        case 10: {
          const center = (v0 + v1 + v2 + v3) / 4;
          if (center > level) {
            push(edge.left(x, y, v0, v3), edge.top(x, y, v0, v1));
            push(edge.right(x, y, v1, v2), edge.bottom(x, y, v3, v2));
          } else {
            push(edge.top(x, y, v0, v1), edge.right(x, y, v1, v2));
            push(edge.left(x, y, v0, v3), edge.bottom(x, y, v3, v2));
          }
          break;
        }
        case 11:
          push(edge.top(x, y, v0, v1), edge.right(x, y, v1, v2));
          break;
        case 12:
          push(edge.left(x, y, v0, v3), edge.right(x, y, v1, v2));
          break;
        case 13:
          push(edge.bottom(x, y, v3, v2), edge.right(x, y, v1, v2));
          break;
        case 14:
          push(edge.top(x, y, v0, v1), edge.left(x, y, v0, v3));
          break;
      }
    }
  }
  return segs;
}

/** Chain unordered contour segments into polylines. */
export function chainSegs(segs: Seg[]): number[][] {
  const key = (x: number, y: number) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
  const adj = new Map<string, number[]>();
  const touch = (x: number, y: number, i: number) => {
    const k = key(x, y);
    let list = adj.get(k);
    if (!list) adj.set(k, (list = []));
    list.push(i);
  };
  segs.forEach((s, i) => {
    touch(s.ax, s.ay, i);
    touch(s.bx, s.by, i);
  });

  const used = new Uint8Array(segs.length);
  const out: number[][] = [];

  const walk = (start: number, startKey: string) => {
    const pts: number[] = [];
    let seg = start;
    let at = startKey;
    while (seg >= 0 && !used[seg]) {
      used[seg] = 1;
      const s = segs[seg];
      const atA = key(s.ax, s.ay) === at;
      const px = atA ? s.ax : s.bx;
      const py = atA ? s.ay : s.by;
      const nx = atA ? s.bx : s.ax;
      const ny = atA ? s.by : s.ay;
      if (pts.length === 0) pts.push(px, py);
      pts.push(nx, ny);
      at = key(nx, ny);
      const next = (adj.get(at) ?? []).find((i) => !used[i]);
      seg = next === undefined ? -1 : next;
    }
    if (pts.length >= 4) out.push(pts);
  };

  for (const [k, list] of adj) {
    if (list.length === 1 && !used[list[0]]) walk(list[0], k);
  }
  for (let i = 0; i < segs.length; i++) {
    if (!used[i]) walk(i, key(segs[i].ax, segs[i].ay));
  }
  return out;
}

function colorAt(f: Field, x: number, y: number, g: GlobalSettings, mode: ContourStyle['colorMode']): string {
  const px = Math.max(0, Math.min(f.w - 1, Math.round(x)));
  const py = Math.max(0, Math.min(f.h - 1, Math.round(y)));
  const i = py * f.w + px;
  if (mode === 'mono') return g.ink;
  if (mode === 'gradient') return css(mixRgb(hexToRgb(g.gradA), hexToRgb(g.gradB), 1 - f.lum[i]));
  return css([f.rgb[i * 3], f.rgb[i * 3 + 1], f.rgb[i * 3 + 2]]);
}

/** 03 — level-set outlines traced from the image and turned into smooth polylines. */
export function renderContours(f: Field, g: GlobalSettings, s: ContourStyle): Group[] {
  if (!s.enabled) return [];
  const small = downsample(f, 300);
  const w = small.w + 2;
  const h = small.h + 2;
  // replicate the border instead of padding with white, so the frame itself is not drawn
  const padded = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(small.h - 1, Math.max(0, y - 1));
    for (let x = 0; x < w; x++) {
      const sx = Math.min(small.w - 1, Math.max(0, x - 1));
      padded[y * w + x] = small.lum[sy * small.w + sx];
    }
  }
  const lum = blurField(padded, w, h, Math.round(s.blur));

  const cell = f.w / g.cols;
  const width = Math.max(0.2, s.weight * (f.w / 1200));
  const dash = s.dash ? [cell * 0.5, cell * 0.42] : undefined;

  const byColor = new Map<string, Part[]>();
  const levels = Math.max(1, Math.round(s.levels));

  for (let k = 1; k <= levels; k++) {
    const level = k / (levels + 1);
    const segs = marchingSquares(lum, w, h, level);
    if (!segs.length) continue;
    for (const poly of chainSegs(segs)) {
      let pts = simplify(poly, 0.7);
      if (pts.length < 4) continue;
      if (s.smooth > 0) pts = chaikin(pts, Math.round(s.smooth));
      for (let i = 0; i < pts.length; i += 2) {
        pts[i] = (pts[i] - 1) * small.step + small.step / 2;
        pts[i + 1] = (pts[i + 1] - 1) * small.step + small.step / 2;
      }
      const mid = Math.max(0, (pts.length / 2) & ~1);
      const color = colorAt(f, pts[mid], pts[mid + 1], g, s.colorMode);
      let list = byColor.get(color);
      if (!list) byColor.set(color, (list = []));
      list.push({ pts });
    }
  }

  const paintBase: Paint = { width, dash };
  const groups: Group[] = [];
  for (const [color, parts] of byColor) groups.push({ paint: { ...paintBase, stroke: color }, parts });
  return groups;
}
