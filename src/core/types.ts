export type ColorMode = 'source' | 'mono' | 'gradient';

export type StyleId = 'chars' | 'particles' | 'contours' | 'halftone' | 'blocks';

export interface GlobalSettings {
  /** number of character columns across the image */
  cols: number;
  brightness: number;
  contrast: number;
  gamma: number;
  invert: boolean;
  removeWhite: boolean;
  whiteThreshold: number;
  seed: number;
  /** stroke weight for glyph strokes, as % of cell height */
  lineWeight: number;
  ink: string;
  gradA: string;
  gradB: string;
  background: 'transparent' | 'paper' | 'ink' | 'custom';
  bgColor: string;
  exportWidth: number;
}

export interface CharStyle {
  enabled: boolean;
  opacity: number;
  colorMode: ColorMode;
  ramp: string;
  scale: number;
  bold: boolean;
}

export interface ParticleStyle {
  enabled: boolean;
  opacity: number;
  colorMode: ColorMode;
  density: number;
  size: number;
  jitter: number;
  glyphs: boolean;
}

export interface ContourStyle {
  enabled: boolean;
  opacity: number;
  colorMode: ColorMode;
  levels: number;
  weight: number;
  smooth: number;
  dash: boolean;
  blur: number;
}

export interface HalftoneStyle {
  enabled: boolean;
  opacity: number;
  colorMode: ColorMode;
  shape: 'circle' | 'square' | 'line';
  scale: number;
  dither: boolean;
}

export interface BlockStyle {
  enabled: boolean;
  opacity: number;
  colorMode: ColorMode;
  cols: number;
  palette: number;
  dither: boolean;
}

export interface Settings {
  global: GlobalSettings;
  chars: CharStyle;
  particles: ParticleStyle;
  contours: ContourStyle;
  halftone: HalftoneStyle;
  blocks: BlockStyle;
}

export const DEFAULT_SETTINGS: Settings = {
  global: {
    cols: 92,
    brightness: 0,
    contrast: 1,
    gamma: 1,
    invert: false,
    removeWhite: true,
    whiteThreshold: 0.94,
    seed: 7,
    lineWeight: 7,
    ink: '#141414',
    gradA: '#ff5a1f',
    gradB: '#2f6bff',
    background: 'paper',
    bgColor: '#f4f1ea',
    exportWidth: 2400,
  },
  chars: {
    enabled: true,
    opacity: 1,
    colorMode: 'source',
    ramp: ' .:-=+*#%@',
    scale: 1,
    bold: false,
  },
  particles: {
    enabled: false,
    opacity: 0.9,
    colorMode: 'source',
    density: 0.5,
    size: 0.75,
    jitter: 0.75,
    glyphs: false,
  },
  contours: {
    enabled: false,
    opacity: 0.9,
    colorMode: 'source',
    levels: 6,
    weight: 1.2,
    smooth: 1,
    dash: false,
    blur: 1,
  },
  halftone: {
    enabled: false,
    opacity: 1,
    colorMode: 'source',
    shape: 'circle',
    scale: 1,
    dither: true,
  },
  blocks: {
    enabled: false,
    opacity: 1,
    colorMode: 'source',
    cols: 52,
    palette: 8,
    dither: true,
  },
};
