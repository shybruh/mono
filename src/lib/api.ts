import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { ensureFileAccess } from "./platform";

export type Repeat = "off" | "all" | "one";

export interface TrackMeta {
  path: string;
  title: string;
  artist?: string | null;
  album?: string | null;
  albumArtist?: string | null;
  genre?: string | null;
  year?: number | null;
  track?: number | null;
  trackTotal?: number | null;
  disc?: number | null;
  duration: number;
  bitrate?: number | null;
  sampleRate?: number | null;
  channels?: number | null;
  bitDepth?: number | null;
  format: string;
  rgTrackGain?: number | null;
  rgTrackPeak?: number | null;
  rgAlbumGain?: number | null;
  rgAlbumPeak?: number | null;
  hasCover: boolean;
  bpm?: number | null;
  key?: string | null;
  /** File modification time, Unix seconds. */
  mtime: number;
  inferred: boolean;
}

export interface CrateNode {
  name: string;
  path: string;
  kind: "folder" | "playlist";
  children: CrateNode[];
}

export interface IndexEntry {
  path: string;
  title: string;
  artist?: string | null;
  album?: string | null;
  dir: string;
}

export interface SmartRule {
  field: string;
  op: string;
  value: string;
  value2?: string | null;
}

export interface SmartCrate {
  id: string;
  name: string;
  matchAll: boolean;
  limit?: number | null;
  /** What comes first (and survives the limit): newest by default. */
  order?: "added" | "plays" | "rating" | "played" | "liked" | null;
  rules: SmartRule[];
}

/** Likes, ratings and play counts, kept by Mono per file path. */
export interface Stat {
  liked?: boolean;
  /** Unix seconds. */
  likedAt?: number;
  /** 0 (unrated) to 5. */
  rating?: number;
  plays?: number;
  /** Unix seconds. */
  lastPlayed?: number;
}

export interface Config {
  roots: string[];
  volume: number;
  rgMode: "off" | "track" | "album";
  rgPreamp: number;
  repeat: Repeat;
  history: boolean;
  discord: boolean;
  discordAppId: string;
  discordArt: boolean;
  theme: string;
  customTheme: { bg: string; fg: string; accent: string };
  /** Desktop: the OS material shows through the window. */
  translucent: boolean;
  material: "mica" | "acrylic";
  deckMeters: string[];
  vizOpen: boolean;
  vizMeters: string[];
  coverAccent: boolean;
  lyricsOnline: boolean;
  metaOnline: boolean;
  autoUpdate: boolean;
  resume: boolean;
  /** Desktop: closing the main window hides it to the tray. */
  tray: boolean;
  smartCrates: SmartCrate[];
  /** Custom sub-folder order: parent path → child paths. */
  crateOrder: Record<string, string[]>;
  eq: import("./eq").EqSettings;
  eqPresets: import("./eq").EqPreset[];
  crossfeed: number;
  crossfade: number;
  seekStyle: "waveform" | "bar";
  /** What shuffle draws from: the list you played from, or every watched folder. */
  shuffleScope: "crate" | "library";
}

export interface LyricLine {
  time: number | null;
  text: string;
}

export interface Lyrics {
  synced: boolean;
  source: "file" | "embedded" | "lrclib";
  lines: LyricLine[];
}

export interface LyricsFound {
  lyrics: Lyrics | null;
  lookup: { artist: string; title: string; album: string | null; duration: number } | null;
}

export interface AppInfo {
  version: string;
  discordBuiltin: boolean;
}

export interface PlayerState {
  playing: boolean;
  index: number | null;
  queue: string[];
  speed: number;
  semitones: number;
  /** Reverb amount, 0 (off) to 1. */
  reverb: number;
  volume: number;
  loopA: number | null;
  loopB: number | null;
  repeat: Repeat;
  rgMode: string;
  rgPreamp: number;
}

export interface TrackEvent {
  index: number;
  meta: TrackMeta;
  gainDb: number;
}

export interface PositionEvent {
  pos: number;
  duration: number;
}

export interface Meters {
  spectrum: number[];
  scope: number[];
  /** Interleaved L, R samples for the vectorscope. */
  stereo: number[];
  peakL: number;
  peakR: number;
  lufsM: number;
  lufsS: number;
}

export interface TagEdit {
  title?: string | null;
  artist?: string | null;
  album?: string | null;
  albumArtist?: string | null;
  genre?: string | null;
  year?: number | null;
  track?: number | null;
  trackTotal?: number | null;
  disc?: number | null;
  bpm?: number | null;
  key?: string | null;
}

/**
 * Runs a command that changes music files. On Android that first needs "All
 * files access": without it the system page that grants it opens, and this
 * attempt fails so nothing half-saves.
 */
function editing<T>(run: () => Promise<T>): Promise<T> {
  return ensureFileAccess() ? run() : Promise.reject(new Error("Allow Mono to manage files, then try again"));
}

export const api = {
  getConfig: () => invoke<Config>("get_config"),
  updateConfig: (patch: Partial<Config>) => invoke<Config>("update_config", { patch }),

  crates: () => invoke<CrateNode[]>("crates"),
  tracks: (path: string) => invoke<TrackMeta[]>("tracks", { path }),
  historyTracks: (days: number) => invoke<TrackMeta[]>("history_tracks", { days }),
  libraryIndex: () => invoke<IndexEntry[]>("library_index"),
  smartTracks: (def: SmartCrate) => invoke<TrackMeta[]>("smart_tracks", { def }),
  stats: () => invoke<Record<string, Stat>>("stats"),
  setLiked: (path: string, liked: boolean) => invoke<Stat>("set_liked", { path, liked }),
  setRating: (path: string, rating: number) => invoke<Stat>("set_rating", { path, rating }),
  addPlay: (path: string) => invoke<Stat>("add_play", { path }),
  trackMeta: (path: string) => invoke<TrackMeta>("track_meta", { path }),
  waveform: (path: string, buckets: number) => invoke<number[]>("waveform", { path, buckets }),
  cover: (path: string) => invoke<string | null>("cover", { path }),
  lyrics: (path: string) => invoke<LyricsFound>("lyrics", { path }),
  saveLrc: (path: string, lrc: string) => editing(() => invoke<Lyrics | null>("save_lrc", { path, lrc })),
  storeLyrics: (path: string, raw: string | null, pinned: boolean) =>
    invoke<Lyrics | null>("store_lyrics", { path, raw, pinned }),
  appInfo: () => invoke<AppInfo>("app_info"),
  sortDropped: (paths: string[]) => invoke<{ folders: string[]; audio: string[] }>("sort_dropped", { paths }),
  rescan: () => invoke<void>("rescan"),
  setUiHidden: (hidden: boolean) => invoke<void>("set_ui_hidden", { hidden }),
  savePlaylist: (path: string, tracks: string[]) => editing(() => invoke<void>("save_playlist", { path, tracks })),

  writeTags: (path: string, tags: TagEdit) => editing(() => invoke<TrackMeta>("write_tags", { path, tags })),
  setCover: (path: string, image: string) => editing(() => invoke<void>("set_cover", { path, image })),
  setCoverData: (path: string, data: string, mime: string) =>
    editing(() => invoke<void>("set_cover_data", { path, data, mime })),
  removeCover: (path: string) => editing(() => invoke<void>("remove_cover", { path })),
  analyseTrack: (path: string) => editing(() => invoke<TrackMeta>("analyse_track", { path })),
  renumber: (paths: string[]) => editing(() => invoke<void>("renumber", { paths })),

  playQueue: (paths: string[], index: number) => invoke<void>("play_queue", { paths, index }),
  setQueue: (paths: string[], index: number) => invoke<void>("set_queue", { paths, index }),
  playIndex: (index: number) => invoke<void>("play_index", { index }),
  toggle: () => invoke<void>("toggle"),
  play: () => invoke<void>("play"),
  pause: () => invoke<void>("pause"),
  next: () => invoke<void>("next"),
  prev: () => invoke<void>("prev"),
  seek: (pos: number) => invoke<void>("seek", { pos }),
  seekRelative: (delta: number) => invoke<void>("seek_relative", { delta }),
  setLoop: (a: number | null, b: number | null) => invoke<void>("set_loop", { a, b }),
  setSpeed: (speed: number) => invoke<void>("set_speed", { speed }),
  setPitch: (semitones: number) => invoke<void>("set_pitch", { semitones }),
  setReverb: (amount: number) => invoke<void>("set_reverb", { amount }),
  setVolume: (volume: number) => invoke<void>("set_volume", { volume }),
  setRepeat: (repeat: Repeat) => invoke<void>("set_repeat", { repeat }),
  syncState: () => invoke<void>("sync_state"),
  /** `fields`: which lists to fill (bit 1 spectrum, 2 scope, 4 stereo). */
  setMeters: (on: boolean, seq: number, fields: number) => invoke<void>("set_meters", { on, seq, fields }),

  openDeck: () => invoke<void>("open_deck"),
  closeDeck: () => invoke<void>("close_deck"),
  quit: () => invoke<void>("quit"),
  discordArt: (path: string, url: string | null) => invoke<void>("discord_art", { path, url }),
};

export const on = {
  state: (cb: (s: PlayerState) => void): Promise<UnlistenFn> =>
    listen<PlayerState>("player-state", (e) => cb(e.payload)),
  track: (cb: (t: TrackEvent) => void) => listen<TrackEvent>("track", (e) => cb(e.payload)),
  position: (cb: (p: PositionEvent) => void) => listen<PositionEvent>("position", (e) => cb(e.payload)),
  meters: (cb: (m: Meters) => void) => listen<Meters>("meters", (e) => cb(e.payload)),
  config: (cb: (c: Config) => void) => listen<Config>("config", (e) => cb(e.payload)),
  libraryChanged: (cb: (dirs: string[]) => void) =>
    listen<string[]>("library-changed", (e) => cb(e.payload)),
  libraryIndexed: (cb: () => void) => listen("library-indexed", () => cb()),
  openFiles: (cb: (paths: string[]) => void) => listen<string[]>("open-files", (e) => cb(e.payload)),
};
