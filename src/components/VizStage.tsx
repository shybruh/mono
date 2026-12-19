import { useEffect, useRef } from "react";
import { metersFresh, NEED_SPECTRUM, onMetersFrame, useMeters } from "@/hooks/useMeters";
import { resolveColor, toOklch } from "@/lib/accent";
import { bandAvg, sceneById, type Frame } from "@/lib/scenes";
import { useStore } from "@/lib/store";
import { isAndroidApp } from "@/lib/platform";

/**
 * The longest side the scenes draw at (the canvas is scaled up from there),
 * and the shortest time between frames. Phones draw smaller and at 30 fps to
 * spare the battery.
 */
const MAX_SIDE = isAndroidApp ? 720 : 1600;
const MIN_FRAME_MS = isAndroidApp ? 31 : 0;

/** The accent's OKLCH hue, read from the page's --brand colour. */
function brandHue(el: Element): number {
  const c = resolveColor(el, "var(--brand)");
  const ok = c.match(/oklch\(\s*[\d.]+%?\s+[\d.]+\s+([\d.]+)/i);
  if (ok) return Number(ok[1]);
  const rgb = c.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  return rgb ? toOklch(Number(rgb[1]), Number(rgb[2]), Number(rgb[3])).h : 263;
}

const dbToFrac = (db: number) => Math.max(0, Math.min(1, (db + 48) / 48));

/**
 * Runs one visualiser scene full-size. It animates while music is playing
 * and for a moment after, then holds the last frame, so a paused player
 * costs nothing.
 */
export function VizStage({ scene, onClick }: { scene: string; onClick?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // Every scene reads the spectrum (for the bass and the beat).
  const meters = useMeters(NEED_SPECTRUM | (sceneById(scene)?.uses ?? 0));
  const cover = useStore((s) => s.cover);
  const coverImg = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!cover) {
      coverImg.current = null;
      return;
    }
    const img = new Image();
    img.decoding = "async";
    img.src = cover;
    coverImg.current = img;
  }, [cover]);

  useEffect(() => {
    const el = canvas.current;
    const def = sceneById(scene);
    if (!el || !def) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;

    let state: unknown = null;
    let size = "";
    let raf = 0;
    let wait = 0;
    let last = performance.now();
    const start = last;
    let hue = brandHue(el);
    let hueAt = 0;
    let bassAvg = 0;
    let beat = 0;
    let lastBeat = 0;
    let quietSince = 0;

    const frame = () => {
      raf = 0;
      const now = performance.now();
      // Sleep until the next frame is due instead of asking for every screen
      // refresh: a waiting animation-frame request keeps the WebView
      // producing frames at the display's full rate.
      if (now - last < MIN_FRAME_MS - 2) {
        wait = window.setTimeout(() => {
          wait = 0;
          raf = requestAnimationFrame(frame);
        }, MIN_FRAME_MS - (now - last));
        return;
      }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      const cw = el.clientWidth;
      const ch = el.clientHeight;
      if (!cw || !ch) return;
      const scale = Math.min(window.devicePixelRatio || 1, MAX_SIDE / Math.max(cw, ch));
      const pw = Math.round(cw * scale);
      const ph = Math.round(ch * scale);
      if (el.width !== pw || el.height !== ph) {
        el.width = pw;
        el.height = ph;
      }
      const key = `${pw}x${ph}`;
      if (key !== size) {
        size = key;
        state = def.init(cw, ch);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, pw, ph);
      }
      if (now - hueAt > 500) {
        hue = brandHue(el);
        hueAt = now;
      }

      const fresh = metersFresh();
      const m = fresh ? meters.current.current : null;
      const sp = m?.spectrum ?? [];
      const bass = bandAvg(sp, 0, 10);
      // A kick: the bass jumps well above its recent average.
      bassAvg += (bass - bassAvg) * Math.min(1, dt * 3);
      const t = (now - start) / 1000;
      if (bass > 0.3 && bass > bassAvg * 1.25 && t - lastBeat > 0.22) {
        beat = 1;
        lastBeat = t;
      } else beat = Math.max(0, beat - dt * 3);

      const { player } = useStore.getState();
      const f: Frame = {
        m,
        t,
        dt,
        level: m ? dbToFrac(Math.max(m.peakL, m.peakR)) : 0,
        bass,
        mid: bandAvg(sp, 10, 50),
        treble: bandAvg(sp, 50, 96),
        beat,
        hue,
        cover: coverImg.current,
        playing: player.playing,
        speed: player.speed || 1,
      };

      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      if (!def.persist) {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, cw, ch);
      }
      ctx.save();
      def.draw(ctx, cw, ch, f, state);
      ctx.restore();

      // Keep going while music plays, then let trails settle and stop.
      if (fresh || player.playing) quietSince = now;
      if (now - quietSince < 1500) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && !wait) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    quietSince = performance.now();
    kick();
    const offFrame = onMetersFrame(kick);
    const ro = new ResizeObserver(kick);
    ro.observe(el);
    const unsub = useStore.subscribe((s, p) => {
      if (s.player.playing !== p.player.playing || s.cover !== p.cover) {
        quietSince = performance.now();
        kick();
      }
    });
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(wait);
      offFrame();
      ro.disconnect();
      unsub();
    };
  }, [scene, meters]);

  return <canvas ref={canvas} onClick={onClick} className="absolute inset-0 block size-full bg-black" />;
}
