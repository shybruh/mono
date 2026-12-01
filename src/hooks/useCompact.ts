import { useSyncExternalStore } from "react";
import { isAndroidApp } from "@/lib/platform";

// Phone-width layout. The desktop window can't get this narrow (its minimum
// width is 760 px), so the desktop app never switches to it. The Android app
// always uses it, including in landscape.
const query = "(max-width: 639px)";
const mq = typeof window !== "undefined" ? window.matchMedia(query) : null;

const subscribe = (cb: () => void) => {
  mq?.addEventListener("change", cb);
  return () => mq?.removeEventListener("change", cb);
};

export const isCompact = () => isAndroidApp || !!mq?.matches;

export function useCompact(): boolean {
  return useSyncExternalStore(subscribe, isCompact, () => false);
}
