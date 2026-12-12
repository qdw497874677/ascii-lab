import type { Cell } from './field';
import type { ColorMode, GlobalSettings } from './types';

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

/** Quantize to 4 bits per channel so SVG groups stay small. */
export function css(rgb: [number, number, number], bits = 4): string {
  const step = 256 >> bits;
  const q = (v: number) => Math.min(255, Math.round(clamp255(v) / step) * step);
  return `rgb(${q(rgb[0])},${q(rgb[1])},${q(rgb[2])})`;
}

export function colorForCell(cell: Cell, g: GlobalSettings, mode: ColorMode, t?: number): string {
  if (mode === 'mono') return g.ink;
  if (mode === 'gradient') {
    const k = t ?? 1 - cell.lum;
    return css(mixRgb(hexToRgb(g.gradA), hexToRgb(g.gradB), k));
  }
  return css([cell.r, cell.g, cell.b]);
}

/** Average the original colors over a rectangular region of the field. */
export function averageColor(
  rgb: Uint8ClampedArray,
  cov: Float32Array,
  fw: number,
  fh: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): [number, number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  let wsum = 0;
  let csum = 0;
  let n = 0;
  const xa = Math.max(0, Math.floor(x0));
  const ya = Math.max(0, Math.floor(y0));
  const xb = Math.min(fw, Math.ceil(x1));
  const yb = Math.min(fh, Math.ceil(y1));
  for (let y = ya; y < yb; y++) {
    for (let x = xa; x < xb; x++) {
      const p = y * fw + x;
      const a = cov[p];
      r += rgb[p * 3] * a;
      g += rgb[p * 3 + 1] * a;
      b += rgb[p * 3 + 2] * a;
      wsum += a;
      csum += a;
      n++;
    }
  }
  if (wsum <= 0) return [0, 0, 0, n ? csum / n : 0];
  return [r / wsum, g / wsum, b / wsum, n ? csum / n : 0];
}
