import type { CharStyle, GlobalSettings } from '../types';
import { gridStats, type Field } from '../field';
import { glyphParts, glyphBox, GLYPH_CAP } from '../font';
import { colorForCell } from '../color';
import type { Group, Part } from '../geometry';

/** 01 — brightness sampled per cell and mapped to a density ramp of single-stroke glyphs. */
export function renderChars(f: Field, g: GlobalSettings, s: CharStyle): Group[] {
  if (!s.enabled) return [];
  const grid = gridStats(f, g.cols);
  const ramp = Array.from(s.ramp).filter((c) => c !== '\n' && c !== '\r');
  if (ramp.length < 2) return [];

  const byColor = new Map<string, Part[]>();
  const maxCap = grid.cellH * 0.66 * s.scale;
  const baseline = grid.cellH * 0.78;
  const width = Math.max(0.12, (g.lineWeight / 100) * grid.cellH);
  const n = ramp.length;

  for (const cell of grid.cells) {
    if (cell.cov < 0.1) continue;
    const d = 1 - cell.lum;
    if (d < 0.06) continue;
    const idx = Math.min(n - 1, Math.max(1, Math.round(d * (n - 1))));
    const ch = ramp[idx];
    if (!ch || ch === ' ') continue;
    const color = colorForCell(cell, g, s.colorMode);
    let list = byColor.get(color);
    if (!list) byColor.set(color, (list = []));
    // wide glyphs (@, M, %) get squeezed so neighbours never collide
    const box = glyphBox(ch, s.bold);
    const ink = Math.max(1, box.max - box.min);
    const cap = Math.min(maxCap, (cell.w * 0.82 * GLYPH_CAP) / ink);
    const polys = glyphParts(ch, cell.x + cell.w / 2, cell.y + baseline, cap, s.bold);
    for (const pts of polys) list.push({ pts });
  }

  const groups: Group[] = [];
  for (const [color, parts] of byColor) groups.push({ paint: { stroke: color, width }, parts });
  return groups;
}
