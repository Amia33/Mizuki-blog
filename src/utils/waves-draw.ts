export const VIEWBOX = { x: 0, y: 24, w: 150, h: 28 } as const;

const WAVE_PATH_D =
  "M-160 44c30 0 58-18 88-18s 58 18 88 18 58-18 88-18 58 18 88 18 v48h-352z";

const WAVE_PATH_X_MIN = -160;
const WAVE_PATH_X_MAX = 192;
const WAVE_X_MIN = WAVE_PATH_X_MIN + 48;
const WAVE_X_MAX = WAVE_PATH_X_MAX + 48;
const WAVE_STRIP_W = WAVE_X_MAX - WAVE_X_MIN;

const WAVE_LAYERS = [
  { y: 0, alpha: 0.25, duration: 8, delay: 0 },
  { y: 3, alpha: 0.5, duration: 9, delay: -2.25 },
  { y: 5, alpha: 0.65, duration: 10, delay: -5 },
  { y: 7, alpha: 0.75, duration: 11, delay: -8.25 },
];

const TRANSLATE_FROM = -90;
const TRANSLATE_TO = 85;
const EASE = [0.5, 0.5, 0.45, 0.5] as const;

function sampleBezierX(u: number, x1: number, x2: number): number {
  return 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
}

function sampleBezierY(u: number, y1: number, y2: number): number {
  return 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
}

function sampleBezierDX(u: number, x1: number, x2: number): number {
  return (
    3 * (1 - u) * (1 - u) * x1 +
    6 * (1 - u) * u * (x2 - x1) +
    3 * u * u * (1 - x2)
  );
}

export function cubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  t: number,
): number {
  const clamped = Math.min(1, Math.max(0, t));
  let u = clamped;
  for (let i = 0; i < 6; i += 1) {
    const x = sampleBezierX(u, x1, x2) - clamped;
    const dx = sampleBezierDX(u, x1, x2);
    if (Math.abs(x) < 1e-5 || Math.abs(dx) < 1e-6) break;
    u -= x / dx;
    u = Math.min(1, Math.max(0, u));
  }
  return sampleBezierY(u, y1, y2);
}

function ease(t: number): number {
  return cubicBezier(...EASE, t);
}

let cachedPath: Path2D | null | undefined;
function getWavePath(): Path2D | null {
  if (cachedPath === undefined) {
    try {
      cachedPath = new Path2D(WAVE_PATH_D);
    } catch {
      cachedPath = null;
    }
  }
  return cachedPath;
}

export class WavesRenderer {
  private ctx: CanvasRenderingContext2D;
  private width: number;
  private height: number;
  private dpr: number;
  private fillColor: string;
  private startTime = 0;

  constructor(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    dpr: number,
    fillColor: string,
  ) {
    this.ctx = ctx;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.fillColor = fillColor;
  }

  setSize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.dpr = dpr;
  }

  setFillColor(color: string): void {
    this.fillColor = color;
  }

  draw(now: number, startTime: number): void {
    if (!this.startTime) this.startTime = startTime;
    const { ctx, width, height, dpr } = this;
    if (width <= 0 || height <= 0) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const path = getWavePath();
    if (!path) return;

    const sx = width / VIEWBOX.w;
    const sy = height / VIEWBOX.h;
    const elapsed = Math.max(0, (now - this.startTime) / 1000);

    ctx.fillStyle = this.fillColor;
    for (const layer of WAVE_LAYERS) {
      const progress =
        (((elapsed + layer.delay) % layer.duration) + layer.duration) %
        layer.duration;
      const phase = progress / layer.duration;
      const offset =
        TRANSLATE_FROM + (TRANSLATE_TO - TRANSLATE_FROM) * ease(phase);

      ctx.save();
      ctx.globalAlpha = layer.alpha;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.transform(sx, 0, 0, sy, 0, (-VIEWBOX.y + layer.y) * sy);
      for (let k = -2; k <= 2; k += 1) {
        ctx.save();
        ctx.translate(48 + offset + k * WAVE_STRIP_W, 0);
        ctx.fill(path);
        ctx.restore();
      }
      ctx.restore();
    }
  }
}
