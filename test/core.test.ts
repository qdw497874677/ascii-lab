import { describe, expect, it } from 'vitest';
import { buildField, gridStats } from '../src/core/field';
import { DEFAULT_SETTINGS, type Settings } from '../src/core/types';
import { renderAll } from '../src/core/render';
import { toSVG } from '../src/core/svg';
import { marchingSquares, chainSegs } from '../src/core/styles/contours';
import { simplify, circle } from '../src/core/geometry';
import { glyphParts, glyphWidth } from '../src/core/font';

function image(w: number, h: number, paint: (x: number, y: number, data: Uint8ClampedArray) => void): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = 255;
      paint(x, y, data);
    }
  }
  return data;
}

describe('field', () => {
  it('removes white paper and keeps dark pixels', () => {
    const w = 24;
    const h = 24;
    const data = image(w, h, (x, y, d) => {
      if (x > 6 && x < 18 && y > 6 && y < 18) {
        const i = (y * w + x) * 4;
        d[i] = 10;
        d[i + 1] = 10;
        d[i + 2] = 10;
      }
    });
    const g = { ...DEFAULT_SETTINGS.global, removeWhite: true };
    const f = buildField(data, w, h, g);
    expect(f.cov[0]).toBe(0);
    expect(f.cov[12 * w + 12]).toBe(1);
    expect(f.lum[12 * w + 12]).toBeLessThan(0.1);
  });

  it('respects tone controls and stays in range', () => {
    const data = image(8, 8, (x, y, d) => {
      const i = (y * 8 + x) * 4;
      const v = Math.round((x / 7) * 255);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    });
    for (const gamma of [0.4, 1, 2.2]) {
      const f = buildField(data, 8, 8, { ...DEFAULT_SETTINGS.global, gamma });
      for (const v of f.lum) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
    const a = buildField(data, 8, 8, { ...DEFAULT_SETTINGS.global, brightness: -0.2 });
    const b = buildField(data, 8, 8, { ...DEFAULT_SETTINGS.global, brightness: 0.2 });
    expect(b.lum[0]).toBeGreaterThan(a.lum[0]);
  });

  it('averages cells by grid', () => {
    const data = image(40, 30, () => {});
    const f = buildField(data, 40, 30, DEFAULT_SETTINGS.global);
    const grid = gridStats(f, 10);
    expect(grid.cols).toBe(10);
    expect(grid.rows).toBeGreaterThan(0);
    expect(grid.cells.length).toBe(grid.cols * grid.rows);
    expect(grid.cellW).toBeCloseTo(4);
  });
});

describe('geometry', () => {
  it('simplifies a straight line to two points', () => {
    const pts: number[] = [];
    for (let i = 0; i < 20; i++) pts.push(i, i * 2);
    const out = simplify(pts, 0.01);
    expect(out).toHaveLength(4);
    expect(out[0]).toBe(0);
    expect(out[out.length - 2]).toBe(19);
  });

  it('builds closed circles', () => {
    const c = circle(5, 5, 2, 12);
    expect(c.closed).toBe(true);
    expect(c.pts).toHaveLength(24);
  });
});

describe('glyphs', () => {
  it('has printable ASCII glyphs with sensible metrics', () => {
    for (const ch of 'Aa09@#%&') {
      expect(glyphParts(ch, 10, 20, 12).length).toBeGreaterThan(0);
      expect(glyphWidth(ch, 12)).toBeGreaterThan(0);
    }
    expect(glyphParts(' ', 0, 0, 10)).toHaveLength(0);
  });

  it('places the baseline where asked', () => {
    const pts = glyphParts('A', 0, 50, 20).flat();
    let maxY = -Infinity;
    for (let i = 1; i < pts.length; i += 2) maxY = Math.max(maxY, pts[i]);
    expect(maxY).toBeCloseTo(50, 0);
  });
});

describe('contours', () => {
  it('traces a disk with marching squares', () => {
    const w = 64;
    const h = 64;
    const lum = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        lum[y * w + x] = Math.hypot(x - 32, y - 32) < 20 ? 0.2 : 0.8;
      }
    }
    const segs = marchingSquares(lum, w, h, 0.5);
    expect(segs.length).toBeGreaterThan(20);
    const polys = chainSegs(segs);
    expect(polys.length).toBeGreaterThan(0);
    const longest = polys.sort((a, b) => b.length - a.length)[0];
    expect(longest.length / 2).toBeGreaterThan(20);
    const deg = new Map<string, number>();
    for (const s of segs) {
      for (const [x, y] of [[s.ax, s.ay], [s.bx, s.by]]) {
        const k = `${Math.round(x * 1000)},${Math.round(y * 1000)}`;
        deg.set(k, (deg.get(k) ?? 0) + 1);
      }
    }
    const loose = [...deg.values()].filter((n) => n === 1).length;
    expect(loose / deg.size).toBeLessThan(0.2);
  });
});

describe('render + svg', () => {
  it('renders every style without NaNs', () => {
    const w = 64;
    const h = 48;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const d = Math.hypot(x - 24, y - 24) < 16;
        data[i] = d ? 20 : 240;
        data[i + 1] = d ? 60 : 220;
        data[i + 2] = d ? 90 : 200;
        data[i + 3] = 255;
      }
    }
    const settings = structuredClone(DEFAULT_SETTINGS) as Settings;
    const f = buildField(data, w, h, settings.global);

    for (const key of ['chars', 'particles', 'contours', 'halftone', 'blocks'] as const) {
      const s = structuredClone(settings) as Settings;
      for (const k of ['chars', 'particles', 'contours', 'halftone', 'blocks'] as const) s[k].enabled = k === key;
      s.global.cols = 60;
      s.blocks.cols = 24;
      const res = renderAll(f, s.global, s);
      expect(res.parts).toBeGreaterThan(0);
      const svg = toSVG(res, s.global);
      expect(svg.startsWith('<svg')).toBe(true);
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).not.toContain('NaN');
      expect(svg).not.toContain('Infinity');
      expect(svg).toContain('viewBox');
    }
  });
});
