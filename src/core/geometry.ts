export interface Part {
  /** flat [x0, y0, x1, y1, ...] */
  pts: number[];
  closed?: boolean;
}

export interface Paint {
  fill?: string;
  stroke?: string;
  /** stroke width in field units */
  width?: number;
  dash?: number[];
}

export interface Group {
  paint: Paint;
  parts: Part[];
}

export interface Layer {
  id: string;
  name: string;
  opacity: number;
  blend: 'normal' | 'multiply' | 'screen';
  groups: Group[];
}

export interface RenderResult {
  w: number;
  h: number;
  layers: Layer[];
  parts: number;
  ms: number;
}

export function circle(cx: number, cy: number, r: number, segments = 14): Part {
  const pts: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return { pts, closed: true };
}

export function rect(x: number, y: number, w: number, h: number): Part {
  return { pts: [x, y, x + w, y, x + w, y + h, x, y + h], closed: true };
}

export function rotatedRect(cx: number, cy: number, w: number, h: number, angle: number): Part {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const hw = w / 2;
  const hh = h / 2;
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  const pts: number[] = [];
  for (const [x, y] of corners) pts.push(cx + x * c - y * s, cy + x * s + y * c);
  return { pts, closed: true };
}

/** Ramer-Douglas-Peucker on a flat point list. */
export function simplify(pts: number[], tolerance: number): number[] {
  if (pts.length <= 6) return pts;
  const n = pts.length / 2;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const tol2 = tolerance * tolerance;
  const stack: Array<[number, number]> = [[0, n - 1]];

  while (stack.length) {
    const [a, b] = stack.pop()!;
    if (b - a < 2) continue;
    const ax = pts[a * 2];
    const ay = pts[a * 2 + 1];
    const bx = pts[b * 2];
    const by = pts[b * 2 + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy || 1e-9;
    let best = -1;
    let bestD = tol2;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i * 2];
      const py = pts[i * 2 + 1];
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
      const qx = ax + t * dx;
      const qy = ay + t * dy;
      const d2 = (px - qx) ** 2 + (py - qy) ** 2;
      if (d2 > bestD) {
        bestD = d2;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }

  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]);
  return out;
}

/** Chaikin corner cutting for smoother contours. */
export function chaikin(pts: number[], passes: number, closed = false): number[] {
  let cur = pts;
  for (let p = 0; p < passes; p++) {
    const n = cur.length / 2;
    if (n < 3) return cur;
    const out: number[] = [];
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const x0 = cur[(i % n) * 2];
      const y0 = cur[(i % n) * 2 + 1];
      const j = (i + 1) % n;
      const x1 = cur[j * 2];
      const y1 = cur[j * 2 + 1];
      out.push(x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25);
      out.push(x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75);
    }
    if (!closed) out.push(cur[(n - 1) * 2], cur[(n - 1) * 2 + 1]);
    cur = out;
  }
  return cur;
}

/** Small deterministic PRNG. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
