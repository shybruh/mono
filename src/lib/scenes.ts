// Full-screen visualiser scenes for Theater. Each scene draws one frame onto a
// 2D canvas from the meters stream (spectrum, scope, stereo, peaks) plus a few
// values derived from it (bass, beat). Scenes marked `persist` keep the last
// frame and fade it themselves (feedback and trails); the rest start from
// black every frame.

import { oklchToHex } from "./accent";
import type { Meters } from "./api";
import { isAndroidApp } from "./platform";
import { NEED_SCOPE, NEED_STEREO } from "@/hooks/useMeters";

export interface Frame {
  /** Latest analysis frame, or null while nothing is playing. */
  m: Meters | null;
  /** Seconds since the stage started, and since the last frame. */
  t: number;
  dt: number;
  /** 0..1: overall loudness, and the low / mid / high parts of the spectrum. */
  level: number;
  bass: number;
  mid: number;
  treble: number;
  /** 1 on a kick, falling back to 0 over about a third of a second. */
  beat: number;
  /** The accent's OKLCH hue, in degrees. */
  hue: number;
  cover: HTMLImageElement | null;
  playing: boolean;
  speed: number;
}

export interface Scene<S = unknown> {
  id: string;
  name: string;
  /** The meter lists it reads beyond the spectrum (NEED_SCOPE, NEED_STEREO). */
  uses?: number;
  persist?: boolean;
  init: (w: number, h: number) => S;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, f: Frame, s: S) => void;
}

const TAU = Math.PI * 2;
const wrap = (h: number) => ((h % 360) + 360) % 360;
const col = (L: number, C: number, h: number, a = 1) => `oklch(${L} ${C} ${wrap(h)} / ${a})`;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

/** Mean of spectrum bands [a, b). */
export function bandAvg(sp: ArrayLike<number>, a: number, b: number) {
  let s = 0;
  const end = Math.min(b, sp.length);
  for (let i = a; i < end; i++) s += sp[i];
  return end > a ? s / (end - a) : 0;
}

/** Fades what's on the canvas toward black. */
function fade(ctx: CanvasRenderingContext2D, w: number, h: number, a: number) {
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  ctx.fillRect(0, 0, w, h);
}

function offscreen(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

// ------------------------------------------------------------------ ambience

/** Smoke that swirls outward: the last frame drawn back slightly zoomed and turned, with the waveform as a ring. */
const ambience: Scene<{ copy: HTMLCanvasElement | null; spin: number }> = {
  id: "ambience",
  name: "Ambience",
  uses: NEED_SCOPE,
  persist: true,
  init: () => ({ copy: null, spin: 1 }),
  draw(ctx, w, h, f, s) {
    const src = ctx.canvas;
    if (!s.copy || s.copy.width !== src.width || s.copy.height !== src.height) s.copy = offscreen(src.width, src.height);
    const cc = s.copy.getContext("2d")!;
    cc.globalCompositeOperation = "copy";
    cc.drawImage(src, 0, 0);
    if (f.beat > 0.95) s.spin = -s.spin;

    ctx.save();
    ctx.globalCompositeOperation = "copy";
    ctx.translate(w / 2, h / 2);
    ctx.rotate(s.spin * (0.003 + f.bass * 0.012));
    const z = 1.012 + f.level * 0.012 + f.beat * 0.02;
    ctx.scale(z, z);
    ctx.drawImage(s.copy, -w / 2, -h / 2, w, h);
    ctx.restore();
    fade(ctx, w, h, 0.12);

    const sc = f.m?.scope;
    if (!sc?.length) return;
    const r0 = Math.min(w, h) * (0.12 + f.level * 0.08);
    for (const [k, L, a] of [
      [0, 0.72, 0.8],
      [120, 0.6, 0.5],
    ] as const) {
      ctx.beginPath();
      const n = sc.length;
      for (let i = 0; i <= n; i++) {
        const v = sc[i % n];
        const ang = (i / n) * TAU + f.t * 0.3;
        const r = r0 * (1 + v * 0.9) + k * 0.1;
        const x = w / 2 + Math.cos(ang) * r;
        const y = h / 2 + Math.sin(ang) * r;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = col(L, 0.19, f.hue + k + f.t * 12, a);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (f.beat > 0.6) {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r0 * 2);
      g.addColorStop(0, col(0.7, 0.2, f.hue + 180, 0.08 * f.beat));
      g.addColorStop(1, col(0.75, 0.2, f.hue + 180, 0));
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
    }
  },
};

// ------------------------------------------------------------------ bars

const BARS = 32;

/** Segmented bars with falling peak caps and a reflection on the floor. */
const bars: Scene<{ peak: Float32Array; vel: Float32Array }> = {
  id: "bars",
  name: "Bars",
  init: () => ({ peak: new Float32Array(BARS), vel: new Float32Array(BARS) }),
  draw(ctx, w, h, f, s) {
    const bg = ctx.createRadialGradient(w / 2, h * 0.75, 0, w / 2, h * 0.75, Math.max(w, h) * 0.7);
    bg.addColorStop(0, col(0.2, 0.05, f.hue, 1));
    bg.addColorStop(1, "#000");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const sp = f.m?.spectrum ?? [];
    const per = Math.max(1, Math.floor((sp.length || 96) / BARS));
    const floor = h * 0.74;
    const maxH = h * 0.58;
    const pad = w * 0.08;
    const slot = (w - pad * 2) / BARS;
    const bw = slot * 0.72;
    const seg = Math.max(4, h / 90);
    const segs = Math.floor(maxH / seg);

    for (let i = 0; i < BARS; i++) {
      const v = clamp(bandAvg(sp, i * per, (i + 1) * per) * 1.1);
      if (v >= s.peak[i]) {
        s.peak[i] = v;
        s.vel[i] = 0;
      } else {
        s.vel[i] += f.dt * 1.6;
        s.peak[i] = Math.max(0, s.peak[i] - s.vel[i] * f.dt);
      }
      const x = pad + i * slot + (slot - bw) / 2;
      const lit = Math.round(v * segs);
      for (let k = 0; k < lit; k++) {
        const fr = k / segs;
        ctx.fillStyle = col(0.55 + fr * 0.3, 0.2, f.hue - fr * 70, 1);
        ctx.fillRect(x, floor - (k + 1) * seg + 1, bw, seg - 2);
        // Reflection: half height, faint.
        ctx.fillStyle = col(0.55 + fr * 0.3, 0.2, f.hue - fr * 70, 0.16 * (1 - fr));
        ctx.fillRect(x, floor + k * seg * 0.5 + 3, bw, seg * 0.5 - 1);
      }
      const py = floor - Math.max(1, Math.round(s.peak[i] * segs)) * seg - 3;
      ctx.fillStyle = col(0.95, 0.05, f.hue, 0.9);
      ctx.fillRect(x, py, bw, 2);
    }
  },
};

// ------------------------------------------------------------------ fire

interface FireState {
  cols: number;
  rows: number;
  heat: Float32Array;
  img: ImageData;
  off: HTMLCanvasElement;
  lut: Uint8ClampedArray;
  lutHue: number;
}

function fireLut(hue: number) {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const k = i / 255;
    // Black → deep accent → hot accent shifted warm → near white.
    const hex = oklchToHex(Math.min(0.97, k ** 0.75), 0.22 * Math.sin(Math.min(1, k * 1.1) * Math.PI), hue + k * 50);
    lut[i * 3] = parseInt(hex.slice(1, 3), 16);
    lut[i * 3 + 1] = parseInt(hex.slice(3, 5), 16);
    lut[i * 3 + 2] = parseInt(hex.slice(5, 7), 16);
  }
  return lut;
}

/** Flames rising from the spectrum, low notes on the left. */
const fire: Scene<FireState> = {
  id: "fire",
  name: "Fire",
  init(w, h) {
    // Phones get a coarser grid: the simulation is the costly part.
    const cols = isAndroidApp ? 120 : 240;
    const rows = Math.max(isAndroidApp ? 40 : 60, Math.min(isAndroidApp ? 110 : 160, Math.round((cols * h) / Math.max(1, w))));
    const off = offscreen(cols, rows);
    return {
      cols,
      rows,
      heat: new Float32Array(cols * rows),
      img: new ImageData(cols, rows),
      off,
      lut: fireLut(0),
      lutHue: -1,
    };
  },
  draw(ctx, w, h, f, s) {
    if (Math.abs(s.lutHue - f.hue) > 2) {
      s.lut = fireLut(f.hue);
      s.lutHue = f.hue;
    }
    const { cols, rows, heat } = s;
    const sp = f.m?.spectrum ?? [];
    const used = Math.min(sp.length, 72);
    const base = (rows - 1) * cols;
    for (let x = 0; x < cols; x++) {
      const v = used ? sp[Math.floor((x / cols) * used)] : 0;
      heat[base + x] = clamp((v * 1.15 + f.beat * 0.25) * (0.55 + Math.random() * 0.7));
    }
    // Each cell rises one row, drifting sideways at random and sometimes
    // cooling, which tears the heat into tongues. Quiet music cools faster.
    const cool = 0.05 - f.level * 0.025;
    for (let y = 0; y < rows - 1; y++) {
      const below = (y + 1) * cols;
      for (let x = 0; x < cols; x++) {
        const r = (Math.random() * 3) | 0;
        const dx = Math.min(cols - 1, Math.max(0, x - r + 1));
        const v = heat[below + x] - (r & 1) * cool * Math.random();
        heat[y * cols + dx] = v > 0 ? v : 0;
      }
    }
    const d = s.img.data;
    for (let i = 0; i < cols * rows; i++) {
      const k = Math.min(255, Math.round(heat[i] * 255)) * 3;
      d[i * 4] = s.lut[k];
      d[i * 4 + 1] = s.lut[k + 1];
      d[i * 4 + 2] = s.lut[k + 2];
      d[i * 4 + 3] = 255;
    }
    s.off.getContext("2d")!.putImageData(s.img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(s.off, 0, 0, cols, rows - 2, 0, 0, w, h);
  },
};

// ------------------------------------------------------------------ waves

const WAVE_ROWS = 36;
const WAVE_PTS = 96;

/** The waveform's recent history as a landscape of ridges coming toward you. */
const waves: Scene<{ hist: Float32Array[]; acc: number }> = {
  id: "waves",
  name: "Waves",
  uses: NEED_SCOPE,
  init: () => ({ hist: [], acc: 0 }),
  draw(ctx, w, h, f, s) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    const sc = f.m?.scope;
    s.acc += f.dt;
    if (sc?.length && s.acc > 1 / 30) {
      s.acc = 0;
      const row = new Float32Array(WAVE_PTS);
      for (let i = 0; i < WAVE_PTS; i++) row[i] = sc[Math.floor((i / WAVE_PTS) * sc.length)];
      s.hist.push(row);
      if (s.hist.length > WAVE_ROWS) s.hist.shift();
    }
    const n = s.hist.length;
    const top = h * 0.22;
    for (let k = 0; k < n; k++) {
      const p = (k + 1) / WAVE_ROWS; // 0 far → 1 near
      const depth = p ** 1.7;
      const y0 = top + depth * h * 0.62;
      const half = w * (0.18 + 0.3 * depth);
      const amp = h * (0.02 + 0.12 * depth);
      const row = s.hist[k];
      ctx.beginPath();
      for (let i = 0; i < WAVE_PTS; i++) {
        const u = i / (WAVE_PTS - 1);
        // Taper the ends so each ridge rises out of flat ground.
        const env = Math.sin(u * Math.PI) ** 1.5;
        const x = w / 2 - half + u * half * 2;
        const y = y0 - Math.abs(row[i]) * amp * env * 2.2 - row[i] * amp * env * 0.4;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      // Fill below in black so nearer ridges hide the ones behind.
      ctx.lineTo(w / 2 + half, y0 + 4);
      ctx.lineTo(w / 2 - half, y0 + 4);
      ctx.closePath();
      ctx.fillStyle = "#000";
      ctx.fill();
      ctx.strokeStyle = col(0.45 + depth * 0.45, 0.16, f.hue + (1 - p) * 60, 0.25 + depth * 0.75);
      ctx.lineWidth = 0.75 + depth * 1.25;
      ctx.stroke();
    }
  },
};

// ------------------------------------------------------------------ vinyl

/** The cover as the label of a record turning at 33⅓, with the spectrum around its edge. */
const vinyl: Scene<{ angle: number; arm: number }> = {
  id: "vinyl",
  name: "Vinyl",
  init: () => ({ angle: 0, arm: 0 }),
  draw(ctx, w, h, f, s) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    if (f.playing) s.angle = (s.angle + f.dt * (TAU * (100 / 3 / 60)) * f.speed) % TAU;
    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(w, h) * 0.34;
    const sp = f.m?.spectrum ?? [];

    // Spectrum around the rim, mirrored so lows sit at the top and bottom.
    const n = 64;
    for (let i = 0; i < n; i++) {
      const b = Math.floor((i < n / 2 ? i : n - 1 - i) * ((sp.length || 96) * 0.75) / (n / 2));
      const v = sp[b] ?? 0;
      const ang = (i / n) * TAU - Math.PI / 2;
      const r1 = R * 1.05;
      const r2 = r1 + v * R * 0.45 + 1;
      ctx.strokeStyle = col(0.55 + v * 0.35, 0.18, f.hue + (i / n) * 40, 0.85);
      ctx.lineWidth = Math.max(2, ((TAU * r1) / n) * 0.55);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      ctx.stroke();
    }

    // The disc and its grooves, which light up with the band at that radius.
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fillStyle = "#0b0b0c";
    ctx.fill();
    ctx.lineWidth = 1;
    for (let r = R * 0.4; r < R * 0.98; r += 3) {
      const fr = (r - R * 0.4) / (R * 0.58);
      const v = sp[Math.floor(fr * (sp.length || 1) * 0.8)] ?? 0;
      ctx.strokeStyle = col(0.6, 0.12, f.hue, 0.03 + v * 0.18);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.stroke();
    }
    // Two soft reflections that turn with the record.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(s.angle);
    for (const a of [0.4, 0.4 + Math.PI]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R * 0.98, a, a + 0.35);
      ctx.closePath();
      ctx.fillStyle = "rgba(255,255,255,0.035)";
      ctx.fill();
    }
    // Label: the cover art, turning.
    const lr = R * 0.36;
    ctx.beginPath();
    ctx.arc(0, 0, lr, 0, TAU);
    ctx.clip();
    if (f.cover?.complete && f.cover.naturalWidth) ctx.drawImage(f.cover, -lr, -lr, lr * 2, lr * 2);
    else {
      ctx.fillStyle = col(0.45, 0.15, f.hue);
      ctx.fillRect(-lr, -lr, lr * 2, lr * 2);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.025, 0, TAU);
    ctx.fillStyle = "#000";
    ctx.fill();

    // Tone arm resting in the grooves, bobbing a little on the bass.
    s.arm += (f.bass - s.arm) * Math.min(1, f.dt * 8);
    const px = cx + R * 1.12;
    const py = cy - R * 0.95;
    const tipA = Math.PI * 0.62 + s.arm * 0.02;
    const len = R * 1.25;
    const tx = px + Math.cos(tipA) * len;
    const ty = py + Math.sin(tipA) * len;
    ctx.strokeStyle = "rgba(220,220,225,0.85)";
    ctx.lineWidth = Math.max(2, R * 0.025);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.lineCap = "butt";
    ctx.fillStyle = "rgba(220,220,225,0.9)";
    ctx.beginPath();
    ctx.arc(px, py, R * 0.06, 0, TAU);
    ctx.fill();
  },
};

// ------------------------------------------------------------------ mosaic

const TILES = 9;

/** The cover cut into tiles that rise and brighten with the band at their distance from the middle. */
const mosaic: Scene<{ lift: Float32Array }> = {
  id: "mosaic",
  name: "Mosaic",
  init: () => ({ lift: new Float32Array(TILES * TILES) }),
  draw(ctx, w, h, f, s) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    const sp = f.m?.spectrum ?? [];
    const size = Math.min(w, h) * 0.78;
    const x0 = (w - size) / 2;
    const y0 = (h - size) / 2;
    const t = size / TILES;
    const img = f.cover?.complete && f.cover.naturalWidth ? f.cover : null;
    const iw = img?.naturalWidth ?? 0;
    const ih = img?.naturalHeight ?? 0;
    const mid = (TILES - 1) / 2;
    for (let j = 0; j < TILES; j++) {
      for (let i = 0; i < TILES; i++) {
        const d = Math.hypot(i - mid, j - mid) / Math.hypot(mid, mid);
        const target = sp[Math.floor(d * (sp.length || 1) * 0.7)] ?? 0;
        const k = j * TILES + i;
        s.lift[k] += (target - s.lift[k]) * Math.min(1, f.dt * 14);
        const v = s.lift[k];
        const sc = 0.8 + v * 0.3 + f.beat * 0.08 * (1 - d);
        const cx = x0 + (i + 0.5) * t;
        const cy = y0 + (j + 0.5) * t - v * t * 0.12;
        const half = (t * sc) / 2;
        if (img) {
          ctx.drawImage(img, (i * iw) / TILES, (j * ih) / TILES, iw / TILES, ih / TILES, cx - half, cy - half, half * 2, half * 2);
          ctx.fillStyle = `rgba(0,0,0,${clamp(0.5 - v * 0.6)})`;
        } else {
          ctx.fillStyle = col(0.3 + v * 0.5, 0.15, f.hue + d * 90);
        }
        ctx.fillRect(cx - half, cy - half, half * 2, half * 2);
        if (v > 0.55) {
          ctx.strokeStyle = col(0.85, 0.18, f.hue, (v - 0.55) * 2);
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx - half, cy - half, half * 2, half * 2);
        }
      }
    }
  },
};

// ------------------------------------------------------------------ phosphor

/** The stereo signal traced like an oscilloscope in X-Y mode, glowing and fading. */
const phosphor: Scene<{ gain: number }> = {
  id: "phosphor",
  name: "Phosphor",
  uses: NEED_STEREO,
  persist: true,
  init: () => ({ gain: 1 }),
  draw(ctx, w, h, f, s) {
    fade(ctx, w, h, 0.16);
    const st = f.m?.stereo;
    if (!st?.length) return;
    let peak = 0.05;
    for (let i = 0; i < st.length; i++) peak = Math.max(peak, Math.abs(st[i]));
    // Follow loudness so quiet passages still fill the screen.
    s.gain += (0.9 / peak - s.gain) * Math.min(1, f.dt * 3);
    const g = Math.min(s.gain, 6);
    const k = Math.min(w, h) * 0.42 * g;
    const cx = w / 2;
    const cy = h / 2;
    ctx.globalCompositeOperation = "lighter";
    for (const [lw, a, L] of [
      [4, 0.08, 0.7],
      [1.25, 0.5, 0.85],
    ] as const) {
      ctx.beginPath();
      for (let i = 0; i + 1 < st.length; i += 2) {
        const l = st[i];
        const r = st[i + 1];
        const x = cx + (r - l) * k * 0.7071;
        const y = cy - (l + r) * k * 0.7071;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = col(L, 0.17, f.hue + f.treble * 60, a);
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  },
};

// ------------------------------------------------------------------ warp

interface Star {
  x: number;
  y: number;
  z: number;
}

function star(z = Math.random()): Star {
  return { x: (Math.random() * 2 - 1) * 1.2, y: (Math.random() * 2 - 1) * 1.2, z: 0.05 + z * 0.95 };
}

/** Flying through stars; the louder the music, the faster, with a jolt on each kick. */
const warp: Scene<{ stars: Star[]; speed: number }> = {
  id: "warp",
  name: "Warp",
  persist: true,
  init: () => ({ stars: Array.from({ length: 450 }, () => star()), speed: 0.1 }),
  draw(ctx, w, h, f, s) {
    fade(ctx, w, h, 0.4);
    const want = 0.06 + f.level * 0.55 + f.beat * 0.9;
    s.speed += (want - s.speed) * Math.min(1, f.dt * 6);
    const cx = w / 2;
    const cy = h / 2;
    const fov = Math.min(w, h) * 0.5;
    ctx.lineCap = "round";
    for (const p of s.stars) {
      const z0 = p.z;
      p.z -= s.speed * f.dt;
      if (p.z <= 0.02) {
        Object.assign(p, star(1));
        continue;
      }
      const x1 = cx + (p.x / p.z) * fov;
      const y1 = cy + (p.y / p.z) * fov;
      if (x1 < -50 || x1 > w + 50 || y1 < -50 || y1 > h + 50) {
        Object.assign(p, star(1));
        continue;
      }
      const x0 = cx + (p.x / z0) * fov;
      const y0 = cy + (p.y / z0) * fov;
      const near = 1 - p.z;
      ctx.strokeStyle = col(0.6 + near * 0.38, 0.14 * near, f.hue + p.x * 50, clamp(near * 1.2));
      ctx.lineWidth = 0.5 + near * 2.2;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
  },
};

export const SCENES: Scene<any>[] = [ambience, bars, fire, waves, vinyl, mosaic, phosphor, warp];
export const sceneById = (id: string | null) => SCENES.find((s) => s.id === id) ?? null;
