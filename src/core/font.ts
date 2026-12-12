import { FUTURAL, FUTURAM, type GlyphSet } from './glyphs';

/** Baseline of the Hershey glyphs in font units. */
export const GLYPH_BASE = 22;
/** Cap height in font units. */
export const GLYPH_CAP = 21;

function source(bold: boolean): GlyphSet {
  return bold ? FUTURAM : FUTURAL;
}

/**
 * Transform a glyph to a baseline position and cap height, centered on `x`.
 * Returns polylines as flat coordinate arrays.
 */
export function glyphParts(ch: string, x: number, baseline: number, capHeight: number, bold = false, stretch = 1): number[][] {
  const glyph = source(bold)[ch] ?? FUTURAL[ch];
  if (!glyph) return [];

  const sy = capHeight / GLYPH_CAP;
  const sx = sy * stretch;
  const box = glyphBox(ch, bold);
  const left = x - ((box.min + box.max) / 2) * sx;

  const out: number[][] = [];
  for (const poly of glyph.p) {
    const flat = new Array<number>(poly.length);
    for (let i = 0; i < poly.length; i += 2) {
      flat[i] = left + poly[i] * sx;
      flat[i + 1] = baseline + (poly[i + 1] - GLYPH_BASE) * sy;
    }
    out.push(flat);
  }
  return out;
}

/** Width in pixels the glyph will occupy at the given cap height. */
export function glyphWidth(ch: string, capHeight: number, bold = false, stretch = 1): number {
  const glyph = source(bold)[ch] ?? FUTURAL[ch];
  if (!glyph) return 0;
  return glyph.w * (capHeight / GLYPH_CAP) * stretch;
}

/** Natural glyph width in font units at the cap height. */
export function glyphUnits(ch: string, bold = false): number {
  const glyph = source(bold)[ch] ?? FUTURAL[ch];
  return glyph ? glyph.w : 0;
}

const boxes = new Map<string, { min: number; max: number }>();

/** Horizontal ink extent of a glyph in font units. */
export function glyphBox(ch: string, bold = false): { min: number; max: number } {
  const k = (bold ? 'b' : 'n') + ch;
  const hit = boxes.get(k);
  if (hit) return hit;
  const glyph = source(bold)[ch] ?? FUTURAL[ch];
  let min = 0;
  let max = 1;
  if (glyph) {
    min = Infinity;
    max = -Infinity;
    for (const poly of glyph.p) {
      for (let i = 0; i < poly.length; i += 2) {
        if (poly[i] < min) min = poly[i];
        if (poly[i] > max) max = poly[i];
      }
    }
    if (!Number.isFinite(min)) {
      min = 0;
      max = 1;
    }
  }
  const box = { min, max };
  boxes.set(k, box);
  return box;
}

export const GLYPHS = { FUTURAL, FUTURAM };
