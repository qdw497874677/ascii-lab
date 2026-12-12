import type { Settings } from './core/types';

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? Partial<T[K]> : T[K] };

export interface Preset {
  id: string;
  name: string;
  tag: string;
  patch: DeepPartial<Settings>;
}

export const PRESETS: Preset[] = [
  {
    id: 'poster',
    name: '字符海报',
    tag: '01 · TYPE',
    patch: {
      global: { cols: 104, lineWeight: 6, background: 'paper', removeWhite: true, ink: '#161616', contrast: 1.05 },
      chars: { enabled: true, colorMode: 'source', ramp: ' .:-=+*#%@', scale: 1, bold: false, opacity: 1 },
      particles: { enabled: false },
      contours: { enabled: false },
      halftone: { enabled: false },
      blocks: { enabled: false },
    },
  },
  {
    id: 'signal',
    name: '信号点阵',
    tag: '04 · DITHER',
    patch: {
      global: { cols: 118, background: 'paper', removeWhite: true, exportWidth: 2400 },
      chars: { enabled: false },
      particles: { enabled: false },
      contours: { enabled: false },
      halftone: { enabled: true, colorMode: 'source', shape: 'circle', scale: 1, dither: true, opacity: 1 },
      blocks: { enabled: false },
    },
  },
  {
    id: 'wire',
    name: '轮廓线稿',
    tag: '03 · CONTOUR',
    patch: {
      global: { cols: 96, background: 'paper', removeWhite: true, ink: '#141414', lineWeight: 6 },
      chars: { enabled: false },
      particles: { enabled: false },
      contours: { enabled: true, colorMode: 'mono', levels: 7, weight: 1.1, smooth: 1, dash: false, blur: 1, opacity: 1 },
      halftone: { enabled: false },
      blocks: { enabled: false },
    },
  },
  {
    id: 'pixel',
    name: '像素块面',
    tag: '05 · POSTERIZE',
    patch: {
      global: { cols: 96, background: 'paper', removeWhite: true },
      chars: { enabled: false },
      particles: { enabled: false },
      contours: { enabled: false },
      halftone: { enabled: false },
      blocks: { enabled: true, colorMode: 'source', cols: 64, palette: 8, dither: true, opacity: 1 },
    },
  },
  {
    id: 'terminal',
    name: '绿色终端',
    tag: '01 · MONO',
    patch: {
      global: { cols: 112, background: 'ink', ink: '#7dff9b', lineWeight: 6, removeWhite: true, contrast: 1.15 },
      chars: { enabled: true, colorMode: 'mono', ramp: ' .:-=+*#%@', scale: 1, bold: false, opacity: 1 },
      particles: { enabled: false },
      contours: { enabled: false },
      halftone: { enabled: false },
      blocks: { enabled: false },
    },
  },
  {
    id: 'particles',
    name: '散点粒子',
    tag: '02 · SCATTER',
    patch: {
      global: { cols: 110, background: 'ink', ink: '#f4f1ea', removeWhite: false, contrast: 1.1 },
      chars: { enabled: false },
      particles: { enabled: true, colorMode: 'source', density: 0.55, size: 0.85, jitter: 0.85, glyphs: false, opacity: 0.95 },
      contours: { enabled: false },
      halftone: { enabled: false },
      blocks: { enabled: false },
    },
  },
];

export function applyPreset(base: Settings, preset: Preset): Settings {
  const out = structuredClone(base) as Settings;
  for (const key of Object.keys(preset.patch) as (keyof Settings)[]) {
    Object.assign(out[key] as object, preset.patch[key] as object);
  }
  return out;
}
