/**
 * Visual smoke test: rasterizes a generated sunset, runs each style,
 * and writes the results to qa-out/ for eyeballing.
 * Run with `npx vitest run test/visual.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { Resvg } from '@resvg/resvg-js';
import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';
import { SAMPLE_SVG } from '../src/sample';
import { buildField } from '../src/core/field';
import { renderAll } from '../src/core/render';
import { toSVG } from '../src/core/svg';
import { DEFAULT_SETTINGS, type Settings } from '../src/core/types';

const OUT = path.resolve('qa-out');

function decodePng(buf: Buffer): { data: Uint8ClampedArray; w: number; h: number } {
  const png = PNG.sync.read(buf);
  return {
    data: new Uint8ClampedArray(png.data.buffer, png.data.byteOffset, png.data.byteLength),
    w: png.width,
    h: png.height,
  };
}

function raster(svg: string, width: number): Buffer {
  const r = new Resvg(svg, { fitTo: { mode: 'width', value: width }, background: 'white' });
  return Buffer.from(r.render().asPng());
}

function tune(base: Settings, id: string): Settings {
  const s = structuredClone(base) as Settings;
  for (const k of ['chars', 'particles', 'contours', 'halftone', 'blocks'] as const) s[k].enabled = k === id;
  s.global.cols = 104;
  s.global.background = 'paper';
  s.global.exportWidth = 1200;
  s.blocks.cols = 56;
  return s;
}

describe('visual', () => {
  it('produces a png for every style', { timeout: 120_000 }, () => {
    fs.mkdirSync(OUT, { recursive: true });
    const input = decodePng(raster(SAMPLE_SVG, 1200));
    fs.writeFileSync(path.join(OUT, 'input.png'), raster(SAMPLE_SVG, 1200));

    const base = structuredClone(DEFAULT_SETTINGS) as Settings;
    const field = buildField(input.data, input.w, input.h, base.global);
    const styles = ['chars', 'particles', 'contours', 'halftone', 'blocks'];

    for (const id of styles) {
      const s = tune(base, id);
      const res = renderAll(field, s.global, s);
      const svg = toSVG(res, s.global);
      fs.writeFileSync(path.join(OUT, `${id}.svg`), svg);
      fs.writeFileSync(path.join(OUT, `${id}.png`), raster(svg, 1500));
      expect(res.parts).toBeGreaterThan(100);
      expect(svg).not.toContain('NaN');
    }

    // layered poster: chars + particles
    const layered = tune(base, 'chars');
    layered.particles.enabled = true;
    layered.particles.density = 0.35;
    layered.particles.size = 0.6;
    layered.chars.opacity = 0.85;
    const res = renderAll(field, layered.global, layered);
    fs.writeFileSync(path.join(OUT, 'layered.svg'), toSVG(res, layered.global));
    fs.writeFileSync(path.join(OUT, 'layered.png'), raster(toSVG(res, layered.global), 1000));
    expect(res.parts).toBeGreaterThan(100);
  });
});
