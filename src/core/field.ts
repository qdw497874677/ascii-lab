import type { GlobalSettings } from './types';

export interface Field {
  w: number;
  h: number;
  /** w*h*3 original colors */
  rgb: Uint8ClampedArray;
  /** w*h tone-mapped luminance, 0 (black) .. 1 (white) */
  lum: Float32Array;
  /** w*h coverage 0..1 (alpha with optional white removal) */
  cov: Float32Array;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Build the sampling field from raw RGBA pixels. Pure, DOM-free, runs in Node for tests.
 */
export function buildField(rgba: Uint8ClampedArray, w: number, h: number, g: GlobalSettings): Field {
  const rgb = new Uint8ClampedArray(w * h * 3);
  const lum = new Float32Array(w * h);
  const cov = new Float32Array(w * h);
  const thr = g.whiteThreshold;

  for (let p = 0, q = 0; p < w * h; p++, q += 4) {
    const r = rgba[q];
    const gr = rgba[q + 1];
    const b = rgba[q + 2];
    let a = rgba[q + 3] / 255;

    if (g.removeWhite && a > 0.2) {
      const min = Math.min(r, gr, b) / 255;
      const max = Math.max(r, gr, b) / 255;
      // near-neutral and bright: paper white
      if (min >= thr && max - min <= 0.14) a = 0;
    }

    rgb[p * 3] = r;
    rgb[p * 3 + 1] = gr;
    rgb[p * 3 + 2] = b;
    cov[p] = a;

    let v = (0.2126 * r + 0.7152 * gr + 0.0722 * b) / 255;
    if (g.invert) v = 1 - v;
    v += g.brightness;
    v = (v - 0.5) * g.contrast + 0.5;
    v = clamp01(v);
    if (g.gamma !== 1) v = Math.pow(v, g.gamma);
    lum[p] = v;
  }

  return { w, h, rgb, lum, cov };
}

export interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
  lum: number;
  cov: number;
  r: number;
  g: number;
  b: number;
}

export interface Grid {
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  cells: Cell[];
}

/**
 * Average the field over a uniform grid of cells.
 * `aspect` is cell width / cell height (0.6 gives the classic tall ASCII cell).
 */
export function gridStats(f: Field, cols: number, aspect = 0.6): Grid {
  const c = Math.max(2, Math.min(400, Math.round(cols)));
  const cellW = f.w / c;
  const cellH = cellW / aspect;
  const rows = Math.max(1, Math.ceil(f.h / cellH));
  const n = c * rows;

  const sumL = new Float64Array(n);
  const sumCov = new Float64Array(n);
  const sumR = new Float64Array(n);
  const sumG = new Float64Array(n);
  const sumB = new Float64Array(n);
  const sumW = new Float64Array(n);
  const sumPix = new Float64Array(n);

  for (let y = 0; y < f.h; y++) {
    const cy = Math.min(rows - 1, Math.floor(y / cellH));
    const rowBase = cy * c;
    for (let x = 0; x < f.w; x++) {
      const cx = Math.min(c - 1, Math.floor(x / cellW));
      const i = rowBase + cx;
      const p = y * f.w + x;
      const a = f.cov[p];
      const l = f.lum[p];
      sumL[i] += l * a;
      sumCov[i] += a;
      sumW[i] += a;
      sumPix[i] += 1;
      sumR[i] += f.rgb[p * 3] * a;
      sumG[i] += f.rgb[p * 3 + 1] * a;
      sumB[i] += f.rgb[p * 3 + 2] * a;
    }
  }

  const cells: Cell[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i % c) * cellW;
    const y = Math.floor(i / c) * cellH;
    const wsum = sumW[i];
    cells[i] = {
      x,
      y,
      w: Math.min(cellW, f.w - x),
      h: Math.min(cellH, f.h - y),
      lum: wsum > 0 ? sumL[i] / wsum : 0,
      cov: sumPix[i] > 0 ? sumCov[i] / sumPix[i] : 0,
      r: wsum > 0 ? sumR[i] / wsum : 0,
      g: wsum > 0 ? sumG[i] / wsum : 0,
      b: wsum > 0 ? sumB[i] / wsum : 0,
    };
  }

  return { cols: c, rows, cellW, cellH, cells };
}

/** Bilinear sample of a scalar field at (x, y) in pixel coordinates. */
export function sampleScalar(arr: Float32Array, w: number, h: number, x: number, y: number): number {
  const x0 = Math.max(0, Math.min(w - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(y)));
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const fx = x - x0;
  const fy = y - y0;
  const a = arr[y0 * w + x0];
  const b = arr[y0 * w + x1];
  const c = arr[y1 * w + x0];
  const d = arr[y1 * w + x1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

export interface SmallField {
  w: number;
  h: number;
  lum: Float32Array;
  cov: Float32Array;
  /** field pixels per small pixel */
  step: number;
}

/** Box-downsample the field for contour extraction. */
export function downsample(f: Field, maxDim = 300): SmallField {
  const step = Math.max(1, Math.ceil(Math.max(f.w, f.h) / maxDim));
  const w = Math.ceil(f.w / step);
  const h = Math.ceil(f.h / step);
  const lum = new Float32Array(w * h);
  const cov = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sl = 0;
      let sc = 0;
      let n = 0;
      for (let yy = y * step; yy < Math.min(f.h, (y + 1) * step); yy++) {
        for (let xx = x * step; xx < Math.min(f.w, (x + 1) * step); xx++) {
          const p = yy * f.w + xx;
          sl += f.lum[p] * f.cov[p];
          sc += f.cov[p];
          n++;
        }
      }
      const i = y * w + x;
      lum[i] = sc > 0 ? sl / sc : 0;
      cov[i] = n > 0 ? sc / n : 0;
    }
  }
  return { w, h, lum, cov, step };
}

/** Separable 3-tap blur, repeated `passes` times. Returns a new array. */
export function blurField(lum: Float32Array, w: number, h: number, passes: number): Float32Array {
  if (passes <= 0) return lum;
  const src = new Float32Array(lum);
  const tmp = new Float32Array(lum.length);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const l = src[x > 0 ? i - 1 : i];
        const r = src[x < w - 1 ? i + 1 : i];
        tmp[i] = (l + 2 * src[i] + r) / 4;
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const u = tmp[y > 0 ? i - w : i];
        const d = tmp[y < h - 1 ? i + w : i];
        src[i] = (u + 2 * tmp[i] + d) / 4;
      }
    }
  }
  return src;
}
