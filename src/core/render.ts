import type { Field } from './field';
import type { GlobalSettings, Settings } from './types';
import type { Layer, RenderResult } from './geometry';
import { renderChars } from './styles/chars';
import { renderParticles } from './styles/particles';
import { renderContours } from './styles/contours';
import { renderHalftone } from './styles/halftone';
import { renderBlocks } from './styles/blocks';

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Run every enabled style and stack the layers bottom to top. */
export function renderAll(f: Field, g: GlobalSettings, s: Settings): RenderResult {
  const t0 = now();
  const layers: Layer[] = [];
  let parts = 0;

  const add = (id: string, name: string, opacity: number, groups: Layer['groups']) => {
    if (!groups.length) return;
    for (const group of groups) parts += group.parts.length;
    layers.push({ id, name, opacity, blend: 'normal', groups });
  };

  if (s.blocks.enabled) add('blocks', '像素块面', s.blocks.opacity, renderBlocks(f, g, s.blocks));
  if (s.halftone.enabled) add('halftone', '半调点阵', s.halftone.opacity, renderHalftone(f, g, s.halftone));
  if (s.contours.enabled) add('contours', '轮廓描边', s.contours.opacity, renderContours(f, g, s.contours));
  if (s.chars.enabled) add('chars', '字符化', s.chars.opacity, renderChars(f, g, s.chars));
  if (s.particles.enabled) add('particles', '散点粒子', s.particles.opacity, renderParticles(f, g, s.particles));

  return { w: f.w, h: f.h, layers, parts, ms: now() - t0 };
}
