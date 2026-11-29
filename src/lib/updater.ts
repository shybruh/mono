import { create } from "zustand";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { api } from "@/lib/api";
import { isAndroidApp } from "@/lib/platform";

// Desktop: signed updates from GitHub Releases (see .github/workflows/release.yml);
// the endpoint and public key live in tauri.conf.json → plugins.updater.
// Android: the APK from the latest GitHub release, handed to the system
// installer, which only accepts it over the installed app when it carries the
// same signing key.

type Status = "idle" | "checking" | "current" | "available" | "downloading" | "installing" | "error";

interface UpdaterState {
  status: Status;
  update: { version: string } | null;
  /** 0..1 while downloading. */
  progress: number;
  error: string | null;
  checkedAt: number | null;
}

export const useUpdater = create<UpdaterState>(() => ({
  status: "idle",
  update: null,
  progress: 0,
  error: null,
  checkedAt: null,
}));

/** `window.MonoUpdate`, added by the Android app's activity. */
interface UpdateBridge {
  /** Downloads the APK (answering with `mono:update` events), then opens the installer. */
  install(url: string, version: string): void;
}

declare global {
  interface Window {
    MonoUpdate?: UpdateBridge;
  }
}

let desktopUpdate: Update | null = null;
let apkUrl: string | null = null;

const RELEASES = "https://api.github.com/repos/shybruh/mono/releases/latest";

/** Whether version `a` is newer than `b` (both like "0.8.1"). */
function newer(a: string, b: string) {
  const pa = a.split(/[.-]/).map((n) => parseInt(n, 10) || 0);
  const pb = b.split(/[.-]/).map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d > 0;
  }
  return false;
}

async function checkAndroid(): Promise<{ version: string } | null> {
  const [info, r] = await Promise.all([
    api.appInfo(),
    fetch(RELEASES, { headers: { Accept: "application/vnd.github+json" }, cache: "no-store" }),
  ]);
  if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
  const rel = (await r.json()) as { tag_name: string; assets: { name: string; browser_download_url: string }[] };
  const version = rel.tag_name.replace(/^v/, "");
  const asset = rel.assets.find((a) => /_android_arm64\.apk$/.test(a.name));
  if (!asset || !newer(version, info.version && "0.0.1" /* TEST */)) return null;
  apkUrl = asset.browser_download_url;
  return { version };
}

export async function checkForUpdate() {
  const s = useUpdater.getState();
  if (s.status === "checking" || s.status === "downloading" || s.status === "installing") return s.update;
  useUpdater.setState({ status: "checking", error: null });
  try {
    let update: { version: string } | null;
    if (isAndroidApp) update = await checkAndroid();
    else {
      desktopUpdate = await check();
      update = desktopUpdate && { version: desktopUpdate.version };
    }
    useUpdater.setState({ status: update ? "available" : "current", update, checkedAt: Date.now() });
    return update;
  } catch (e) {
    useUpdater.setState({ status: "error", error: String(e), checkedAt: Date.now() });
    return null;
  }
}

function installAndroid(version: string) {
  const bridge = window.MonoUpdate;
  if (!bridge || !apkUrl) return;
  useUpdater.setState({ status: "downloading", progress: 0, error: null });
  const onEvent = (e: Event) => {
    const d = (e as CustomEvent<{ progress?: number; done?: boolean; error?: string }>).detail;
    if (d.error) {
      window.removeEventListener("mono:update", onEvent);
      useUpdater.setState({ status: "error", error: d.error });
    } else if (d.done) {
      // The system installer is open. If it's dismissed, the update stays on offer.
      window.removeEventListener("mono:update", onEvent);
      useUpdater.setState({ status: "available", progress: 1 });
    } else if (d.progress != null) useUpdater.setState({ progress: d.progress });
  };
  window.addEventListener("mono:update", onEvent);
  bridge.install(apkUrl, version);
}

export async function installUpdate() {
  const { update } = useUpdater.getState();
  if (!update) return;
  if (isAndroidApp) return installAndroid(update.version);
  if (!desktopUpdate) return;
  let total = 0;
  let got = 0;
  useUpdater.setState({ status: "downloading", progress: 0, error: null });
  try {
    await desktopUpdate.downloadAndInstall((ev) => {
      if (ev.event === "Started") total = ev.data.contentLength ?? 0;
      else if (ev.event === "Progress") {
        got += ev.data.chunkLength;
        if (total > 0) useUpdater.setState({ progress: Math.min(1, got / total) });
      } else if (ev.event === "Finished") useUpdater.setState({ status: "installing", progress: 1 });
    });
    await relaunch();
  } catch (e) {
    useUpdater.setState({ status: "error", error: String(e) });
  }
}

const SIX_HOURS = 6 * 60 * 60 * 1000;
let timer: number | undefined;

/** Background checks: shortly after launch, then every six hours. */
export function startAutoCheck(enabled: boolean) {
  window.clearTimeout(timer);
  window.clearInterval(timer);
  if (!enabled || import.meta.env.DEV) return;
  timer = window.setTimeout(() => {
    checkForUpdate();
    timer = window.setInterval(checkForUpdate, SIX_HOURS);
  }, 8000);
}
