import { create } from "zustand";
import { api, type Stat } from "./api";
import { useStore } from "./store";

// Likes, ratings and play counts: loaded once, then kept in step with every
// change Mono makes, so lists and buttons update without asking Rust again.

export const useStats = create<{ map: Record<string, Stat> }>(() => ({ map: {} }));

const NONE: Stat = {};

export const statOf = (path: string | null | undefined): Stat => (path && useStats.getState().map[path]) || NONE;

export function useStat(path: string | null | undefined): Stat {
  return useStats((s) => (path && s.map[path]) || NONE);
}

export async function loadStats() {
  try {
    useStats.setState({ map: await api.stats() });
  } catch {
    /* keep what we have */
  }
}

function put(path: string, stat: Stat) {
  useStats.setState((s) => ({ map: { ...s.map, [path]: stat } }));
  // Smart crates and Liked depend on these; show the change in the open list.
  const v = useStore.getState().view;
  if (v && v.kind !== "crate" && v.kind !== "history") useStore.getState().reloadList();
}

export async function setLiked(paths: string[], liked: boolean) {
  for (const p of paths) put(p, await api.setLiked(p, liked));
}

export function toggleLiked(path: string) {
  return setLiked([path], !statOf(path).liked);
}

/** Setting the rating a track already has clears it. */
export async function setRating(paths: string[], rating: number) {
  const same = paths.every((p) => (statOf(p).rating ?? 0) === rating);
  for (const p of paths) put(p, await api.setRating(p, same ? 0 : rating));
}

/**
 * Counts a play once a track has actually been listened to for half its
 * length or four minutes, whichever comes first (seeking doesn't count).
 * Runs for the lifetime of the main window.
 */
export function startPlayCounting() {
  let path: string | null = null;
  let heard = 0;
  let counted = false;
  let lastPos = 0;
  let lastAt = 0;

  return useStore.subscribe((s) => {
    const p = s.track?.meta.path ?? null;
    const now = performance.now();
    if (p !== path) {
      path = p;
      heard = 0;
      counted = false;
      lastPos = s.pos;
      lastAt = now;
      return;
    }
    if (!p || counted) return;
    const step = s.pos - lastPos;
    const wall = ((now - lastAt) / 1000) * (s.player.speed || 1);
    // Only steady forward progress counts: not seeks, loops or pauses.
    if (s.player.playing && step > 0 && step < wall + 1.5) heard += step;
    lastPos = s.pos;
    lastAt = now;
    const need = Math.min(240, (s.duration || 0) / 2);
    if (need > 0 && heard >= need) {
      counted = true;
      api
        .addPlay(p)
        .then((st) => put(p, st))
        .catch(() => {});
    }
  });
}
