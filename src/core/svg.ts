import type { GlobalSettings } from './types';
import type { Part, RenderResult } from './geometry';

const fmt = (v: number): string => {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
};

function pathD(parts: Part[]): string {
  let d = '';
  for (const part of parts) {
    const pts = part.pts;
    if (pts.length < 4) continue;
    d += `M${fmt(pts[0])} ${fmt(pts[1])}`;
    for (let i = 2; i < pts.length; i += 2) d += `L${fmt(pts[i])} ${fmt(pts[i + 1])}`;
    if (part.closed) d += 'Z';
  }
  return d;
}

export function backgroundFill(g: GlobalSettings): string | null {
  if (g.background === 'paper') return '#f4f1ea';
  if (g.background === 'ink') return '#0b0b0c';
  if (g.background === 'custom') return g.bgColor;
  return null;
}

/**
 * Serialize the render result as a single standalone SVG.
 * All parts that share a paint are merged into one path, so the document stays small
 * and imports into Affinity / Illustrator as editable polygons.
 */
export function toSVG(res: RenderResult, g: GlobalSettings): string {
  const W = res.w;
  const H = res.h;
  const outW = Math.max(64, Math.round(g.exportWidth));
  const outH = Math.max(1, Math.round((outW * H) / W));
  const bg = backgroundFill(g);
  const chunks: string[] = [];

  chunks.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${fmt(W)} ${fmt(H)}">`,
  );
  if (bg) chunks.push(`<rect x="0" y="0" width="${fmt(W)}" height="${fmt(H)}" fill="${bg}"/>`);

  for (const layer of res.layers) {
    if (!layer.groups.length) continue;
    const opacity = layer.opacity < 0.999 ? ` opacity="${+layer.opacity.toFixed(3)}"` : '';
    const blend = layer.blend !== 'normal' ? ` style="mix-blend-mode:${layer.blend}"` : '';
    chunks.push(`<g stroke-linecap="round" stroke-linejoin="round"${opacity}${blend}>`);
    for (const group of layer.groups) {
      const d = pathD(group.parts);
      if (!d) continue;
      const p = group.paint;
      const attrs: string[] = [`d="${d}"`, `fill="${p.fill ?? 'none'}"`];
      if (p.stroke) {
        attrs.push(`stroke="${p.stroke}"`);
        if (p.width) attrs.push(`stroke-width="${fmt(p.width)}"`);
        if (p.dash && p.dash.length) attrs.push(`stroke-dasharray="${p.dash.map(fmt).join(' ')}"`);
      }
      chunks.push(`<path ${attrs.join(' ')}/>`);
    }
    chunks.push('</g>');
  }

  chunks.push('</svg>');
  return chunks.join('\n');
}
