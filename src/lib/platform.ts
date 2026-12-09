/**
 * The Android app, as opposed to the website opened on an Android phone:
 * only the app has Tauri's bridge.
 */
export const isAndroidApp =
  typeof window !== "undefined" && /Android/i.test(navigator.userAgent) && "__TAURI_INTERNALS__" in window;

/** The desktop app on Windows or macOS, which can show the OS material behind the window. */
export const canGlass =
  isAndroidApp ||
  (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window && /Windows|Macintosh/i.test(navigator.userAgent));

/** The desktop app on macOS, which has the menu bar (src-tauri/src/menu.rs). */
export const isMacApp =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window && /Macintosh/i.test(navigator.userAgent);

/** How shortcut hints write the Ctrl / ⌘ key. */
export const modKey = typeof navigator !== "undefined" && /Macintosh/i.test(navigator.userAgent) ? "⌘" : "Ctrl ";

/** Mica or Acrylic is a choice on Windows and Android; macOS has one material. */
export const canPickMaterial = isAndroidApp || (typeof navigator !== "undefined" && /Windows/i.test(navigator.userAgent));

declare global {
  interface Window {
    /** Android app: the system folder picker (answers with a `mono:folder` event). */
    MonoFolders?: { pick(): void; canEdit(): boolean; askEdit(): void };
    /** Android app: sends Mono to the background (playback continues). */
    MonoApp?: { background(): void; setLook(bg: string, light: boolean): void; wallpaperColors(): string };
  }
}

/**
 * Android app: changing music files (tags, covers, lyrics files) needs "All
 * files access". Returns whether it's granted; if not, opens the system page
 * that grants it.
 */
export function ensureFileAccess(): boolean {
  const bridge = window.MonoFolders;
  if (!bridge || bridge.canEdit()) return true;
  bridge.askEdit();
  return false;
}

/**
 * Android app: opens the system folder picker. Resolves to the folder's path,
 * or null if nothing was picked or the folder isn't on the phone's storage.
 */
export function pickAndroidFolder(): Promise<string | null> {
  const bridge = window.MonoFolders;
  if (!bridge) return Promise.resolve(null);
  return new Promise((resolve) => {
    const done = (e: Event) => {
      window.removeEventListener("mono:folder", done);
      resolve((e as CustomEvent<string>).detail || null);
    };
    window.addEventListener("mono:folder", done);
    bridge.pick();
  });
}

/**
 * Android app: the back gesture. `handle` closes the top-most thing on screen
 * and returns true, or returns false when there's nothing left, and Mono then
 * goes to the background instead of closing. Returns a cleanup function.
 */
export function onAndroidBack(handle: () => boolean): () => void {
  if (!isAndroidApp) return () => {};
  let off: (() => void) | undefined;
  let gone = false;
  import("@tauri-apps/api/app")
    .then(({ onBackButtonPress }) =>
      onBackButtonPress(() => {
        if (!handle()) window.MonoApp?.background();
      }),
    )
    .then((l) => {
      if (gone) void l.unregister();
      else off = () => void l.unregister();
    })
    .catch(() => {});
  return () => {
    gone = true;
    off?.();
  };
}
