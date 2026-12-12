import './style.css';
import { DEFAULT_SETTINGS, type ColorMode, type Settings, type StyleId } from './core/types';
import { buildField, type Field } from './core/field';
import { renderAll } from './core/render';
import { toSVG } from './core/svg';
import type { RenderResult } from './core/geometry';
import { PRESETS, applyPreset } from './presets';
import { SAMPLE_SVG } from './sample';
import { decodeImage, download, formatBytes, svgToPng } from './exporter';
import { el, section, inline, rangeRow, toggleRow, segmentRow, colorRow, colorPairRow, textRow, selectRow } from './ui';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const preview = $<HTMLDivElement>('preview');
const drop = $<HTMLDivElement>('drop');
const stage = $<HTMLDivElement>('stage');
const panel = $<HTMLElement>('panel');
const hud = $<HTMLDivElement>('hud');
const toastEl = $<HTMLDivElement>('toast');

let settings: Settings = structuredClone(DEFAULT_SETTINGS);
let pixels: ImageData | null = null;
let field: Field | null = null;
let result: RenderResult | null = null;
let svgText = '';
let toneDirty = true;
let pending = 0;
let zoom = 1;
let fitW = 0;
let fitH = 0;
let toastTimer = 0;

/* ------------------------------------------------------------------ */
/* toast                                                               */
/* ------------------------------------------------------------------ */

function toast(message: string): void {
  toastEl.innerHTML = message;
  toastEl.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2400);
}

/* ------------------------------------------------------------------ */
/* rendering                                                           */
/* ------------------------------------------------------------------ */

function schedule(delay = 60): void {
  if (pending) return;
  pending = window.setTimeout(() => {
    pending = 0;
    drawNow();
  }, delay);
}

function drawNow(): void {
  if (pending) {
    window.clearTimeout(pending);
    pending = 0;
  }
  if (!pixels) return;
  const t0 = performance.now();
  if (!field || toneDirty) {
    field = buildField(pixels.data, pixels.width, pixels.height, settings.global);
    toneDirty = false;
  }
  result = renderAll(field, settings.global, settings);
  svgText = toSVG(result, settings.global);
  preview.innerHTML = svgText;
  layout();
  const elapsed = performance.now() - t0;
  const bytes = new TextEncoder().encode(svgText).length;
  hud.innerHTML =
    `<b>${pixels.width}×${pixels.height}</b> · ${result.parts.toLocaleString('en-US')} 图元` +
    ` · 渲染 ${Math.round(result.ms)} ms · 总计 ${Math.round(elapsed)} ms · SVG ${formatBytes(bytes)}`;
}

function layout(): void {
  if (!result) return;
  const svgEl = preview.querySelector('svg');
  if (!svgEl) return;
  const availW = Math.max(220, stage.clientWidth - 52);
  const availH = Math.max(220, stage.clientHeight - 52);
  const ratio = result.w / result.h;
  let w = availW;
  let h = w / ratio;
  if (h > availH) {
    h = availH;
    w = h * ratio;
  }
  fitW = w;
  fitH = h;
  svgEl.style.maxWidth = 'none';
  svgEl.style.maxHeight = 'none';
  svgEl.style.width = `${Math.round(w * zoom)}px`;
  svgEl.style.height = `${Math.round(h * zoom)}px`;
}

function applyZoom(next: number): void {
  zoom = Math.max(1, Math.min(4, next));
  if (fitW > 0) {
    const svgEl = preview.querySelector('svg');
    if (svgEl) {
      svgEl.style.width = `${Math.round(fitW * zoom)}px`;
      svgEl.style.height = `${Math.round(fitH * zoom)}px`;
    }
  }
}

/* ------------------------------------------------------------------ */
/* loading images                                                      */
/* ------------------------------------------------------------------ */

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i.test(file.name);
}

async function loadBlob(blob: Blob, name = ''): Promise<void> {
  try {
    const img = await decodeImage(blob);
    const naturalW = img.naturalWidth || 1200;
    const naturalH = img.naturalHeight || 900;
    const max = 1400;
    const scale = Math.min(1, max / Math.max(naturalW, naturalH));
    const w = Math.max(1, Math.round(naturalW * scale));
    const h = Math.max(1, Math.round(naturalH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('canvas unavailable');
    ctx.imageSmoothingEnabled = scale < 1;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    pixels = ctx.getImageData(0, 0, w, h);
    field = null;
    toneDirty = true;
    zoom = 1;
    drop.classList.add('hidden');
    drawNow();
    toast(`已载入 <b>${name || `${w}×${h}`}</b> · 本地处理，不会上传`);
  } catch (err) {
    console.error(err);
    toast('这张图片解码失败，换一张试试');
  }
}

function handleFile(file: File | null | undefined): void {
  if (!file || !isImageFile(file)) {
    if (file) toast('请选择图片文件');
    return;
  }
  void loadBlob(file, file.name);
}

/* ------------------------------------------------------------------ */
/* panel                                                               */
/* ------------------------------------------------------------------ */

const COLOR_MODES: Array<[ColorMode, string]> = [
  ['source', '原色'],
  ['mono', '单色'],
  ['gradient', '渐变'],
];

function styleCard(
  id: StyleId,
  num: string,
  title: string,
  sub: string,
  tint: string,
  body: HTMLElement[],
): HTMLElement {
  const style = settings[id];
  const card = el('div', `style-card${style.enabled ? '' : ' is-off'}`);

  const head = el('div', 'style-head');
  const swatch = el('span', 'swatch');
  swatch.style.background = tint;
  const name = el('div', 'style-name', title);
  name.appendChild(el('em', '', `${num} · ${sub}`));

  const toggle = el('label', 'toggle');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = style.enabled;
  input.setAttribute('aria-label', `启用${title}`);
  const track = el('span', 'track');
  toggle.append(input, track);
  input.addEventListener('change', () => {
    style.enabled = input.checked;
    card.classList.toggle('is-off', !input.checked);
    schedule(0);
  });

  head.append(swatch, name, toggle);
  card.appendChild(head);

  const bodyEl = el('div', 'style-body');
  bodyEl.appendChild(
    rangeRow('不透明度', 0.05, 1, 0.01, style.opacity, (v) => v.toFixed(2), (v) => {
      style.opacity = v;
      schedule();
    }),
  );
  bodyEl.appendChild(
    segmentRow('色彩', COLOR_MODES, style.colorMode, (v) => {
      style.colorMode = v;
      schedule();
    }),
  );
  for (const node of body) bodyEl.appendChild(node);
  card.appendChild(bodyEl);
  return card;
}

function buildPresets(): HTMLElement {
  const wrap = el('div', 'presets');
  for (const preset of PRESETS) {
    const b = el('button', 'preset');
    b.type = 'button';
    b.append(el('b', '', preset.name), el('span', '', preset.tag));
    b.addEventListener('click', () => {
      settings = applyPreset(settings, preset);
      toneDirty = true;
      buildPanel();
      drawNow();
      toast(`已套用 <b>${preset.name}</b>`);
    });
    wrap.appendChild(b);
  }
  return wrap;
}

function buildGlobal(): HTMLElement {
  const g = settings.global;
  const sec = section('全局', 'GLOBAL');

  sec.appendChild(
    rangeRow('列数', 24, 200, 2, g.cols, (v) => `${v}`, (v) => {
      g.cols = v;
      schedule();
    }, '横向字符数，越大越细'),
  );

  sec.appendChild(
    inline(
      rangeRow('亮度', -0.5, 0.5, 0.01, g.brightness, (v) => v.toFixed(2), (v) => {
        g.brightness = v;
        tone();
      }),
      rangeRow('对比度', 0.4, 2.4, 0.05, g.contrast, (v) => v.toFixed(2), (v) => {
        g.contrast = v;
        tone();
      }),
    ),
  );

  sec.appendChild(
    inline(
      rangeRow('伽马', 0.4, 2.4, 0.05, g.gamma, (v) => v.toFixed(2), (v) => {
        g.gamma = v;
        tone();
      }),
      rangeRow('笔画', 2, 16, 0.5, g.lineWeight, (v) => `${v.toFixed(1)}%`, (v) => {
        g.lineWeight = v;
        schedule();
      }),
    ),
  );

  sec.appendChild(
    toggleRow('自动抠白底', g.removeWhite, (v) => {
      g.removeWhite = v;
      tone();
    }),
  );

  sec.appendChild(
    rangeRow('白底容差', 0.7, 0.99, 0.01, g.whiteThreshold, (v) => v.toFixed(2), (v) => {
      g.whiteThreshold = v;
      tone();
    }, '越接近 1，只抠掉更纯的白'),
  );

  sec.appendChild(
    toggleRow('反相', g.invert, (v) => {
      g.invert = v;
      tone();
    }),
  );

  sec.appendChild(colorRow('墨色', g.ink, (v) => {
    g.ink = v;
    schedule();
  }));

  sec.appendChild(
    colorPairRow(g.gradA, g.gradB, (v) => {
      g.gradA = v;
      tone();
    }, (v) => {
      g.gradB = v;
      tone();
    }),
  );

  sec.appendChild(
    selectRow('背景', [
      ['transparent', '透明'],
      ['paper', '纸白'],
      ['ink', '墨黑'],
      ['custom', '自定义'],
    ], g.background, (v) => {
      g.background = v as Settings['global']['background'];
      schedule();
    }),
  );

  sec.appendChild(colorRow('自定义底色', g.bgColor, (v) => {
    g.bgColor = v;
    schedule();
  }));

  sec.appendChild(
    rangeRow('导出宽度', 800, 6000, 100, g.exportWidth, (v) => `${v}px`, (v) => {
      g.exportWidth = v;
      schedule();
    }),
  );

  sec.appendChild(
    rangeRow('随机种子', 1, 999, 1, g.seed, (v) => `${v}`, (v) => {
      g.seed = v;
      schedule();
    }, '影响散点与抖动分布'),
  );

  return sec;
}

function tone(): void {
  toneDirty = true;
  schedule(90);
}

function buildStyles(): HTMLElement {
  const sec = section('风格图层', 'LAYERS');
  const chars = settings.chars;
  const particles = settings.particles;
  const contours = settings.contours;
  const halftone = settings.halftone;
  const blocks = settings.blocks;

  sec.appendChild(
    styleCard('chars', '01', '字符化', 'CHARS', 'linear-gradient(135deg,#ff5a1f,#ffd6a8)', [
      textRow('字符集', chars.ramp, (v) => {
        chars.ramp = v;
        schedule();
      }, '从疏到密排列，可输入任意 ASCII 字符'),
      rangeRow('字号', 0.55, 1.2, 0.01, chars.scale, (v) => v.toFixed(2), (v) => {
        chars.scale = v;
        schedule();
      }),
      toggleRow('粗体字形', chars.bold, (v) => {
        chars.bold = v;
        schedule();
      }),
    ]),
  );

  sec.appendChild(
    styleCard('particles', '02', '散点粒子', 'SCATTER', 'radial-gradient(circle at 30% 30%,#2f6bff,#0b0b0c)', [
      rangeRow('密度', 0.1, 1, 0.01, particles.density, (v) => v.toFixed(2), (v) => {
        particles.density = v;
        schedule();
      }),
      rangeRow('大小', 0.3, 1.5, 0.01, particles.size, (v) => v.toFixed(2), (v) => {
        particles.size = v;
        schedule();
      }),
      rangeRow('抖动', 0, 1, 0.01, particles.jitter, (v) => v.toFixed(2), (v) => {
        particles.jitter = v;
        schedule();
      }),
      toggleRow('用字符代替圆点', particles.glyphs, (v) => {
        particles.glyphs = v;
        schedule();
      }),
    ]),
  );

  sec.appendChild(
    styleCard('contours', '03', '轮廓描边', 'CONTOUR', 'repeating-linear-gradient(45deg,#9fe870 0 2px,#12121a 2px 4px)', [
      rangeRow('层数', 2, 10, 1, contours.levels, (v) => `${v}`, (v) => {
        contours.levels = v;
        schedule();
      }),
      rangeRow('线宽', 0.4, 4, 0.1, contours.weight, (v) => v.toFixed(1), (v) => {
        contours.weight = v;
        schedule();
      }),
      inline(
        rangeRow('平滑', 0, 2, 1, contours.smooth, (v) => `${v}`, (v) => {
          contours.smooth = v;
          schedule();
        }),
        rangeRow('模糊', 0, 3, 1, contours.blur, (v) => `${v}`, (v) => {
          contours.blur = v;
          schedule();
        }),
      ),
      toggleRow('虚线描边', contours.dash, (v) => {
        contours.dash = v;
        schedule();
      }),
    ]),
  );

  sec.appendChild(
    styleCard('halftone', '04', '半调点阵', 'HALFTONE', 'radial-gradient(circle,#f4f1ea 1px,#1a1a20 1.6px)', [
      segmentRow('形状', [
        ['circle', '圆点'],
        ['square', '方块'],
        ['line', '线条'],
      ], halftone.shape, (v) => {
        halftone.shape = v;
        schedule();
      }),
      rangeRow('点径', 0.5, 1.6, 0.01, halftone.scale, (v) => v.toFixed(2), (v) => {
        halftone.scale = v;
        schedule();
      }),
      toggleRow('有序抖动', halftone.dither, (v) => {
        halftone.dither = v;
        schedule();
      }),
    ]),
  );

  sec.appendChild(
    styleCard('blocks', '05', '像素块面', 'POSTERIZE', 'linear-gradient(90deg,#ff5a1f 0 33%,#2f6bff 33% 66%,#ffd166 66%)', [
      rangeRow('块数', 16, 120, 2, blocks.cols, (v) => `${v}`, (v) => {
        blocks.cols = v;
        schedule();
      }, '横向像素块数量'),
      rangeRow('调色板', 2, 16, 1, blocks.palette, (v) => `${v} 色`, (v) => {
        blocks.palette = v;
        schedule();
      }),
      toggleRow('抖动混色', blocks.dither, (v) => {
        blocks.dither = v;
        schedule();
      }),
    ]),
  );

  return sec;
}

function buildPanel(): void {
  const scroll = panel.scrollTop;
  panel.innerHTML = '';
  panel.appendChild(buildPresets());
  panel.appendChild(buildGlobal());
  panel.appendChild(buildStyles());
  panel.scrollTop = scroll;
}

/* ------------------------------------------------------------------ */
/* export                                                              */
/* ------------------------------------------------------------------ */

function stamp(): string {
  return new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
}

async function exportPng(btn: HTMLButtonElement): Promise<void> {
  if (!result) return;
  const label = btn.textContent ?? '下载 PNG';
  btn.disabled = true;
  btn.textContent = '渲染中…';
  try {
    drawNow();
    const outW = Math.round(settings.global.exportWidth);
    const outH = Math.max(1, Math.round((outW * result.h) / result.w));
    const blob = await svgToPng(svgText, outW, outH);
    download(blob, `ascii-${stamp()}.png`);
    toast(`PNG 已导出 <b>${outW}×${outH}</b>`);
  } catch (err) {
    console.error(err);
    toast('导出失败，试试降低导出宽度');
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

/* ------------------------------------------------------------------ */
/* wiring                                                              */
/* ------------------------------------------------------------------ */

function wire(): void {
  const fileA = $<HTMLInputElement>('file');
  const fileB = $<HTMLInputElement>('file2');

  fileA.addEventListener('change', () => {
    handleFile(fileA.files?.[0]);
    fileA.value = '';
  });
  fileB.addEventListener('change', () => {
    handleFile(fileB.files?.[0]);
    fileB.value = '';
  });

  const sample = () => void loadBlob(new Blob([SAMPLE_SVG], { type: 'image/svg+xml' }), '示例图');
  $('btn-sample').addEventListener('click', sample);
  $('btn-sample2').addEventListener('click', sample);
  $('btn-sample2').addEventListener('click', () => drop.classList.add('hidden'));

  $('btn-svg').addEventListener('click', () => {
    if (!pixels) {
      toast('先上传一张图片');
      return;
    }
    drawNow();
    download(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }), `ascii-${stamp()}.svg`);
    toast(`SVG 已导出 · ${formatBytes(new TextEncoder().encode(svgText).length)}`);
  });

  $('btn-png').addEventListener('click', (e) => {
    void exportPng(e.currentTarget as HTMLButtonElement);
  });

  $('zoom-in').addEventListener('click', () => applyZoom(zoom * 1.3));
  $('zoom-out').addEventListener('click', () => applyZoom(zoom / 1.3));
  $('zoom-fit').addEventListener('click', () => applyZoom(1));

  window.addEventListener('resize', () => {
    if (result) layout();
  });

  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    if (!Array.from(e.dataTransfer?.types ?? []).includes('Files')) return;
    e.preventDefault();
    dragDepth++;
    drop.classList.remove('hidden');
    drop.classList.add('is-drag');
  });
  window.addEventListener('dragover', (e) => {
    if (Array.from(e.dataTransfer?.types ?? []).includes('Files')) e.preventDefault();
  });
  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      drop.classList.remove('is-drag');
      if (pixels) drop.classList.add('hidden');
    }
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    drop.classList.remove('is-drag');
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
    else if (pixels) drop.classList.add('hidden');
  });

  window.addEventListener('paste', (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          handleFile(file);
          break;
        }
      }
    }
  });
}

buildPanel();
wire();
