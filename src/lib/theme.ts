// App-wide themes. Every colour in the UI derives from three base colours
// (see :root in index.css); a theme only decides those three. Translucency
// (the OS material behind the window) is a separate setting that works with
// any of them.

import { Effect, getCurrentWindow } from "@tauri-apps/api/window";

export interface ThemeColors {
  bg: string;
  fg: string;
  accent: string;
}

export interface ThemePreset extends ThemeColors {
  id: string;
  label: string;
}

export const THEMES: ThemePreset[] = [
  { id: "black", label: "Black", bg: "#09090b", fg: "#e4e4e7", accent: "#a78bfa" },
  { id: "white", label: "White", bg: "#fafafa", fg: "#18181b", accent: "#7c3aed" },
  { id: "custom", label: "Custom", bg: "#09090b", fg: "#e4e4e7", accent: "#a78bfa" },
];

export type Material = "mica" | "acrylic";

/** Themes from before 0.9 map onto the ones left. */
const LEGACY: Record<string, string> = { zinc: "black", phosphor: "black", amber: "black", glass: "black", paper: "white", frost: "white" };

export const themeById = (id: string) => THEMES.find((t) => t.id === (LEGACY[id] ?? id)) ?? THEMES[0];

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h.slice(0, 6), 16);
  if (!Number.isFinite(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** WCAG relative luminance, 0..1. */
export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const isHex = (v: string) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim());

export interface ResolvedTheme {
  colors: ThemeColors;
  /** The OS material behind the window, or null for a solid background. */
  glass: Material | null;
}

export function resolveTheme(
  id: string,
  custom: ThemeColors | null | undefined,
  coverHC: { h: number; c: number } | null,
  coverAccentOn: boolean,
  glass: Material | null,
): ResolvedTheme {
  const preset = themeById(id);
  const base: ThemeColors =
    preset.id === "custom" && custom
      ? {
          bg: isHex(custom.bg) ? custom.bg : preset.bg,
          fg: isHex(custom.fg) ? custom.fg : preset.fg,
          accent: isHex(custom.accent) ? custom.accent : preset.accent,
        }
      : { bg: preset.bg, fg: preset.fg, accent: preset.accent };

  let accent = base.accent;
  if (coverAccentOn && coverHC) {
    const dark = luminance(base.bg) < 0.4;
    // Near-greyscale covers keep the theme accent rather than turning grey.
    if (coverHC.c >= 0.05) accent = `oklch(${dark ? 0.72 : 0.52} ${coverHC.c} ${coverHC.h})`;
  }
  return { colors: { ...base, accent }, glass };
}

function accentForeground(accent: string, el: HTMLElement): string {
  // Resolve any CSS colour (oklch from cover art, hex) to rgb, then pick contrast.
  const probe = document.createElement("span");
  probe.style.color = accent;
  probe.style.display = "none";
  el.appendChild(probe);
  const rgb = getComputedStyle(probe).color.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
  probe.remove();
  const hex = "#" + rgb.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  return luminance(hex) > 0.35 ? "#0b0b0c" : "#fafafa";
}

let glassApplied: Material | null | undefined;

/**
 * Sets the OS material behind the window. Mica is tinted by the wallpaper and
 * stays smooth while dragging; Acrylic blurs whatever is behind the window.
 * Mica needs Windows 11, so Windows 10 gets Acrylic; macOS uses vibrancy.
 */
function setWindowGlass(m: Material | null) {
  if (glassApplied === m) return;
  glassApplied = m;
  const win = getCurrentWindow();
  const effects = m === "acrylic" ? [Effect.Acrylic, Effect.HudWindow] : [Effect.Mica, Effect.Acrylic, Effect.HudWindow];
  (m ? win.setEffects({ effects }) : win.clearEffects()).catch(() => {
    glassApplied = undefined;
  });
}

let themed = false;
let transition: { skipTransition: () => void } | null = null;

/**
 * Applies a theme. After the first paint, colour changes crossfade as a
 * single composited snapshot (a view transition) instead of animating the
 * root colours, which would restyle every element on every frame.
 */
export function applyTheme(t: ResolvedTheme) {
  const root = document.documentElement;
  const same =
    root.dataset.material === (t.glass ?? undefined) &&
    root.style.getPropertyValue("--base-fg") === t.colors.fg &&
    root.style.getPropertyValue("--base-accent") === t.colors.accent &&
    root.style.getPropertyValue("--base-solid") === t.colors.bg;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { skipTransition: () => void } };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (themed && !same && !reduce && doc.startViewTransition && document.visibilityState === "visible") {
    transition?.skipTransition();
    transition = doc.startViewTransition(() => setTheme(t));
  } else {
    setTheme(t);
  }
  themed = true;
}

function setTheme(t: ResolvedTheme) {
  const root = document.documentElement;
  const glass = !!t.glass;
  const dark = luminance(t.colors.bg) < 0.4;
  root.style.setProperty("--base-solid", t.colors.bg);
  // Glass: the page background lets the OS material show through. Mica is
  // already a soft tint, so the overlay stays light to keep it visible.
  root.style.setProperty(
    "--base-bg",
    glass ? `color-mix(in oklch, ${t.colors.bg} ${dark ? 40 : 45}%, transparent)` : t.colors.bg,
  );
  if (glass) root.dataset.glass = "";
  else delete root.dataset.glass;
  if (t.glass) root.dataset.material = t.glass;
  else delete root.dataset.material;
  setWindowGlass(t.glass);
  root.style.setProperty("--base-fg", t.colors.fg);
  root.style.setProperty("--base-accent", t.colors.accent);
  root.style.setProperty("--brand-foreground", accentForeground(t.colors.accent, document.body));
  root.classList.toggle("dark", luminance(t.colors.bg) < 0.4);
  root.style.colorScheme = luminance(t.colors.bg) < 0.4 ? "dark" : "light";
}
