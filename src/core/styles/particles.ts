import type { GlobalSettings, ParticleStyle } from '../types';
import { gridStats, type Field } from '../field';
import { circle, rng, type Group, type Part } from '../geometry';
import { colorForCell } from '../color';
import { glyphParts } from '../font';

/**
 * 02 — scattered particles. Density follows darkness, with seeded jitter and size variance.
 * Can draw dots or tiny glyphs.
 */
export function renderParticles(f: Field, g: GlobalSettings, s: ParticleStyle): Group[] {
  if (!s.enabled) return [];
  const grid = gridStats(f, Math.round(g.cols * 1.3), 1);
  const rand = rng(g.seed * 7919 + 13);
  const ramp = ' .:-=+*#%@';
  const cap = grid.cellH * 0.8 * s.size;

  const dots = new Map<string, Part[]>();
  const glyphs = new Map<string, Part[]>();

  for (let i = 0; i < grid.cells.length; i++) {
    const cell = grid.cells[i];
    if (cell.cov < 0.12) continue;
    const d = 1 - cell.lum;
    if (d < 0.04) continue;
    const keep = Math.pow(d, 2) * (0.25 + s.density);
    if (rand() > keep) continue;

    const jx = (rand() - 0.5) * grid.cellW * s.jitter;
    const jy = (rand() - 0.5) * grid.cellH * s.jitter;
    const cx = cell.x + cell.w / 2 + jx;
    const cy = cell.y + cell.h / 2 + jy;
    const grow = 0.3 + 0.9 * d;
    const color = colorForCell(cell, g, s.colorMode, rand());

    if (s.glyphs) {
      const idx = Math.min(ramp.length - 1, Math.max(1, Math.round(d * (ramp.length - 1))));
      const ch = ramp[idx];
      if (ch === ' ') continue;
      let list = glyphs.get(color);
      if (!list) glyphs.set(color, (list = []));
      for (const pts of glyphParts(ch, cx, cy + cap * 0.36, cap * grow, false)) list.push({ pts });
    } else {
      const r = grid.cellW * 0.5 * s.size * grow * 0.66;
      if (r < 0.12) continue;
      let list = dots.get(color);
      if (!list) dots.set(color, (list = []));
      list.push(circle(cx, cy, r, 10));
    }
  }

  const groups: Group[] = [];
  for (const [color, parts] of dots) groups.push({ paint: { fill: color }, parts });
  for (const [color, parts] of glyphs) groups.push({ paint: { stroke: color, width: Math.max(0.1, grid.cellH * 0.055) }, parts });
  return groups;
}
