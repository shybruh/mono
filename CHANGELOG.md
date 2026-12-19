# Changelog

All notable changes to Mono are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.2.0] - 2026-12-19

Eight full-screen visuals in Theater and on the phone's lyrics screen, and lighter meters.

### Added
- **Visuals in Theater.** The sparkle button in Theater's corner swaps the cover and lyrics for a full-screen visualiser, in the accent colour, with the line being sung shown over it. Eight to pick from: **Ambience** (a swirl of smoke round the waveform), **Bars** (segmented bars with falling caps and a reflection), **Fire** (flames rising from the spectrum), **Waves** (the waveform as ridges coming toward you), **Vinyl** (the cover as a turning record label), **Mosaic** (the cover in tiles that lift with the music), **Phosphor** (the stereo signal traced like an X-Y oscilloscope) and **Warp** (stars that speed up with the music). Click the picture or press `,` and `.` to change; Mono remembers your pick. Visuals stop drawing a moment after you pause.
- **Visuals on phones**, from the sparkle button on the full-screen lyrics screen. Tap the picture for the next one. Phones draw them at 30 fps.

### Changed
- Phones analyse the audio for meters and visuals 30 times a second instead of 60, matching what they draw.
- Meters only receive the data the ones on screen draw, with shorter numbers, so each update is a fraction of the size.

## [1.1.0] - 2026-12-16

Shuffle from the whole library, and your chosen columns on phones.

### Added
- **Shuffle from the whole library** ([#3](https://github.com/shybruh/mono/issues/3)). Settings → Playback → Shuffle from: **This crate** (as before, and the default) or **Whole library**, which mixes in songs from every watched folder while you start from any crate. Each song comes up once, and turning shuffle off goes back to the crate you played from.

### Fixed
- **Phones only showed the #, Title and Time columns** ([#4](https://github.com/shybruh/mono/issues/4)), whatever you picked. Columns chosen by long-pressing the list header now show, and the list scrolls sideways when they don't all fit. Phones keep their own column choice, starting from #, Title and Time, so the desktop's wider set doesn't crowd them.

## [1.0.0] - 2026-12-09

Reverb with Nightcore and Slowed presets, tempo and pitch on phones, a macOS menu bar, and fixes for lyrics, Android themes and skipping while paused.

### Added
- **Reverb**, in the tempo and pitch popover, from off to a large, washed-out room. Two presets sit beside Reset: **Nightcore** (faster and higher, like a sped-up record) and **Slowed** (slower and lower, with reverb). Reset and `0` clear reverb too. Like tempo and pitch, it lasts until Mono is closed. On phones, the gauge button under the player opens the same controls, which brings tempo and pitch to Android too.
- **A real menu bar on macOS** ([#2](https://github.com/shybruh/mono/issues/2)). Settings (`⌘,`) sits in the mono menu, and File, View, Playback, Window and Help menus hold the rest of Mono's actions. New shortcuts: `⌘S` shuffle, `⌘R` repeat, `⌘O` add folder, `⌘I` edit tags, `⌃⌘F` full screen. Quit from the menu saves your place like closing the window does. The buttons at the top of the window stay. Shortcut hints show `⌘` instead of Ctrl on a Mac.

### Fixed
- **White with Translucent on Android showed dark colours or the accent everywhere** ([#1](https://github.com/shybruh/mono/issues/1)). The wallpaper wash blended the background toward the wallpaper's own colours, so a dark wallpaper turned White dark under dark text, and with no wallpaper colours it used the accent, which with Accent from cover art meant the cover's colour all over. The wash now takes only the wallpaper's hue and keeps the theme's lightness, and falls back to a neutral wash.
- **Lower CPU use on Android while playing.** Position updates now go to the page 4 times a second instead of 20, and lyrics schedule their own line changes, so they stay on time.
- **Next and Previous while paused left the old song on screen** until you pressed play. The new song now shows straight away.
- **Switch knobs were invisible with White and Translucent on**, and faint on the desktop. They now use the theme's solid colour.
- **Online lyrics from the wrong song.** A lookup could pick a different song with a similar title, such as "Freaks Like Me" for "Freaks", or the same title by another artist. Lyrics are now only used automatically when the artist matches one of the song's credited names and the title matches once remix or edit notes are set aside. Songs looked up before are looked up again with these rules; versions you picked by hand are kept.

### Changed
- **The album sort sits in the header** beside the list/grid switch, so it stays in place while the grid scrolls. "Date modified" is no longer cut off.

## [0.9.0] - 2026-12-02

Likes, ratings and play counts, translucent themes everywhere, and Mono in the system tray.

### Added
- **Likes, ratings and play counts.** Like the playing song with the heart or `L`, and rate songs from one to five stars from the player, the Rating column or the right-click menu (long-press on phones). A play counts once you've listened to half the song or four minutes. **Liked** sits above your smart crates, newest like first. Smart crates gain rules for liked, rating, plays and last played, and can sort by most played, highest rated, recently played or recently liked, for crates like "top 50" or "five stars I haven't heard in a month". New columns: Liked (on by default), Rating, Plays and Last played. All of it is kept in Mono's data folder, so your files aren't changed.
- **Updates on Android.** Mono checks for a new version like it does on the desktop, shows it at the top of the player, and downloads it and opens the installer with a tap. Android asks once to allow Mono to install apps.
- **Run in system tray** (Settings → Playback → Behaviour, desktop). Closing the window hides Mono to the tray and the music keeps playing. Click the tray icon to bring it back, or right-click it for the playing song, play/pause, next, previous and Quit.
- **Sort the album grid** by artist, album, number of songs, year, length or date modified, in either direction. The choice is remembered.
- **Tap the times to skip on phones.** Under the waveform, tap the elapsed time to go back 5 seconds and the total time to go forward 5 seconds.

### Fixed
- **Empty song list on Android's first launch** until a crate was tapped. The open crate now refreshes once Mono is allowed to read your music.
- **Back on Android closed Mono.** Back now closes the open sheet or menu, then full-screen lyrics, then goes from crates to the player. With nothing left to close, Mono goes to the background and keeps playing.
- **Landscape on Android showed the desktop layout**, with window buttons. The phone layout is now used in both orientations.

### Changed
- **Themes are now Black, White and Custom, and any of them can be translucent.** Translucent is a switch under the themes (Windows, macOS and Android). On Windows you pick the material: Mica, tinted by your wallpaper, or Acrylic, which blurs what's behind the window. On Android, translucent themes take their colours from your wallpaper and follow it when it changes: a soft wash with Mica, a stronger, more colourful one with Acrylic. The status and navigation bars now follow the theme, so White no longer has dark bars. Old themes carry over: Zinc, Phosphor and Amber become Black, Paper becomes White, and Glass and Frost become Black and White with Translucent on.
- **New logo**: a dotted note, two squares and a dot. It's on the app icon, the Android launcher and notification, the title bar and the website. The files are in `docs/brand/`, including `mono-mark.svg` for the mark on its own.

## [0.8.0] - 2026-11-28

Mono comes to Android, and a paused Mono now costs nothing.

### Added
- **Mono for Android.** The same player on your phone (Android 8 or newer, arm64), as an APK with every release. The player is the home screen: the cover, synced lyrics, meters and the waveform seek bar, with crates a swipe away and a mini player tinted with the cover underneath. Up next, the equaliser, settings and the tag editor open as sheets sized for a phone.
  - **Plays in the background** with a notification, lock-screen controls, headset and Bluetooth buttons; pauses for calls and when headphones are unplugged.
  - **Your folders**: starts with the Music folder; add any other from the phone's storage or SD card with the system folder picker.
  - **Lyrics** under the cover or full screen with a tap, looked up online by default on phones.
  - **Long-press a song** to queue it, edit its tags or analyse its BPM and key. Editing asks once for permission to manage files.

### Fixed
- **Constant CPU use on Linux.** Reading a song counted as a change to its folder, so the library kept rescanning itself while Mono was open. Only real changes (files added, removed, renamed or saved) count now.
- **Editing tags of downloads saved with the wrong extension** (for example MP4/AAC audio named `.mp3`) failed with "contains an invalid frame". Mono now goes by what's in the file, and shows its real format (M4A) and bitrate.

### Changed
- **A paused Mono costs nothing.** The audio device stops half a second into a pause and starts again on play, and the meters stop while the window is minimised or hidden.

## [0.7.0] - 2026-11-28

Media keys and the system media panel now control Mono, and the list/album switch responds to every click.

### Added
- **Media keys and system media controls.** Play/pause, next and previous keys (keyboard, headset or Bluetooth) control Mono even when it's in the background, and Mono shows up in the system's media panel with title, artist, album and cover: the Windows media flyout and lock screen, macOS Now Playing, and the media controls of Linux desktops (MPRIS). Seeking from those panels works too. Tracks without art show the mono logo.

### Fixed
- **The track list / album grid switch** often ignored clicks: the track info beside the cover sat on top of it, so only the top edge of each button responded. Long titles also no longer run underneath it.

## [0.6.0] - 2026-11-24

Drop folders onto the window to add them, put your crates in the order you want, and a volume control that follows the cover and the scroll wheel. Macs get a single download.

### Added
- **Drop folders to add them.** Drag a music folder from Explorer or Finder onto the window to add it as a crate; a folder that's already in your library just opens. Dropped audio files play. While you drag, a drop zone fades in over the sidebar for folders, or over the track list for audio files.
- **Reorder crates.** Drag a folder up or down among its neighbours (a line shows where it will land), or right-click it and choose *Move up* / *Move down*. Top-level folders keep the new order in your watched-folders list; sub-folders remember theirs, and new folders slot in by name after the ones you've placed.

### Changed
- **Up next reordering** now picks a track up after a short drag and shows a line where it will land, scrolling the list when you drag near its edges.
- **Volume follows the accent and the scroll wheel.** The volume slider takes the accent colour (from the cover art, when that's on), and scrolling over it changes the volume: 2 % per notch, smoothly on a trackpad.
- **One Mac download.** The Mac app is now a single universal build that runs natively on both Apple Silicon and Intel, instead of separate downloads. Picking the Intel one on an Apple Silicon Mac ran it through Rosetta, which on newer macOS could crash at launch.

## [0.5.0] - 2026-11-23

Your own equaliser presets with A/B compare, and Mono starts again on newer macOS releases.

### Added
- **Your own equaliser presets.** Save the current curve (bands and pre-amp) under a name from the save button next to the preset menu; saved presets appear above the built-in ones. Saving with an existing name updates that preset, and the delete button removes the one that's loaded.
- **A/B compare** in the equaliser: two curves you can flip between while listening, with a button that copies the current one to the other slot. B starts as a copy of A.

### Fixed
- **macOS: Mono wouldn't start on newer macOS releases** ("symbol not found" for `CGDisplayFade`, `SSLSetPeerID` and seven others). Update checks now use rustls instead of Apple's retired SecureTransport, and the window library's exclusive-fullscreen display functions, which Mono never uses, are no longer imported from the system. The release workflow now refuses to publish a Mac build that imports any of them.

## [0.4.0] - 2026-11-23

Mono grows from a player into a small music workstation: a queue, smart crates, BPM and key detection, a parametric equaliser and a few more ways to see your music. It also feels quicker, with lighter cover loading and motion throughout.

### Performance
- **Covers load as images, not text.** Album art used to be read at full size and sent to the window as a long text string for every cover; it's now served directly to the page, with small thumbnails made once and kept on disk. The album grid fills in faster, and large embedded art no longer has to be converted on every track change.
- **Theme and cover-accent changes no longer restyle the whole window on every frame.** The colour change now crossfades as a single snapshot.
- Sorting large crates is faster (one shared text comparer instead of building a new one per comparison).
- The theater view, album grid, tag editor, equaliser, smart crate editor and settings load in their own chunks, fetched once the app is idle, so startup does less work.

### Added
- **Queue**: *Play next* and *Add to queue* from the track list's right-click menu, an **Up next** panel (`Q`) to reorder by dragging, remove or jump to tracks, and **Shuffle** (`S`), which shuffles what's left and restores the original order when turned off.
- **Columns you choose**: right-click the track-list header to show or hide Artist, Album, Album artist, Genre, Year, BPM, Key, Gain, Bitrate, Format, Added and Time. Click a header to sort (again to reverse, a third time for folder order). Key shows as musical (Am) or Camelot (8A).
- **Multi-select**: Ctrl-click, Shift-click, Shift+arrows and `Ctrl+A`. Right-click actions apply to the whole selection, and the tag drawer edits many tracks at once: fields that differ show "Mixed" and only fields you change are written.
- **BPM and key detection** (*Analyse BPM and key* on the selection or the whole crate): tempo from an onset-strength autocorrelation, key from a chroma profile, written to the files' BPM and key tags. Both are also editable in the tag drawer.
- **Parametric equaliser** (`E`): up to 16 bands of bell, low/high shelf, low/high cut (12, 24 or 48 dB/oct) and notch on a frequency graph with a live analyser behind the curve. Drag a node to set frequency and gain, scroll to change Q, double-click to add a band and press Delete to remove one. Values can also be typed. It also has presets, a pre-amp, **headphone crossfeed** and **crossfade** (0-12 s; 0 stays gapless).
- **Sleep timer** (Settings → Sleep timer): pause after 15-90 minutes or at the end of the current track, fading out over the last 10 seconds.
- **Resume where you left off**: Mono reopens on the last queue, track and position, and tracks of 15 minutes or more (mixes, audiobooks) each remember where you stopped.
- **One window at a time**: opening a file while Mono is running hands it to the open window. The installer registers Mono for MP3, FLAC, WAV, OGG and M4A/AAC so it appears in *Open with*.
- **Smart crates**: saved rules (genre, BPM range, key, year, added in the last N days and more, matching all or any) that update with your library.
- **Album grid**: browse the current crate by cover art; open an album or play it from its cover.
- **Spectrogram and vectorscope** visualiser modes, in the visualiser panel and the micro-deck.
- **Lyrics in the micro-deck**: the current synced line next to the meters.
- **Lyrics sync tool** (theater mode): tap along to time lyrics line by line and save them as an `.lrc` next to the song.
- Mono is released under the MIT License (`LICENSE`).
- **Album art in the Discord status**, like Spotify: the cover is shown large with the mono logo as a small badge. Discord can only display images from a public link, so the cover is looked up on iTunes (*Album art in Discord*, on by default when Discord is enabled); with no match the mono logo is shown instead.
- Logo files in `docs/brand/`, including a 1024 px square version for the Discord application's `mono` art asset.
- **Motion throughout**, all short (under 400 ms), and switched off when Windows' *Show animations* setting is off:
  - Theater mode and albums zoom out of the cover you clicked and shrink back into it.
  - Dialogs and side panels spring in; settings pages crossfade, with the highlight sliding between them.
  - The cover and title crossfade on track change, the play button morphs between play and pause, and shuffle and repeat pop when turned on.
  - Albums and album tracks appear in a quick stagger, and the track list rises in when you switch crates.
  - Equaliser nodes grow on hover, pop in when added and shrink away when deleted, and the curve glides between presets.
  - Buttons press in slightly when clicked.

### Changed
- The equaliser is now parametric. Settings from the previous 10-band equaliser aren't carried over, so the equaliser starts flat after updating.
- Settings is wider and split into pages (Library, Playback, Sound, Sleep timer, Appearance, Services, About) with grouped options.
- The logo's waveform bars are now exactly centred (they sat 8 px left), in the app icon too.

### Fixed
- **Discord status sometimes stuck on an old song.** Discord replies to every status update; those replies were never read, so they piled up until Discord stopped accepting updates. Updates could also be dropped after a failed attempt, when skipping quickly hit Discord's rate limit, or when a title or artist was a single character. The status now always converges on the current song: replies are read, updates are paced to stay within Discord's limit with the newest state always sent, and anything that fails is retried after reconnecting.

### Documentation
- Shorter README: features as a single list, screenshots in a grid, a compact benchmark table and shortcuts on one line.
- Added an AI disclosure and the license to the README.
- README screenshots come first and include the equaliser and settings; the feature list moved below.

## [0.3.0] - 2026-11-22

Mono is now about as light on your processor as the classic native players, and the project has a proper front page.

### Performance
- **Up to 90× less CPU when idle and 7× less while playing.** On a Ryzen 7 5700X3D, idle CPU dropped from 1.8 % to 0.02 % and playback from 2.1 % to 0.28 %, level with AIMP (0.23 %) and VLC (0.24 %). Memory while playing fell from 211 MB to 141 MB.
- The waveform, seek bar, spectrum, scope and peak meters now redraw only when something on screen changes, instead of 60 times a second.
- The meter analysis goes quiet once the meters have fallen to silence.
- The seek bar repaints only when the playhead moves a whole pixel; the micro-deck, lyrics and fullscreen seek line update in coarser steps, and the player sends its position 20 times a second instead of 30.
- The audio thread wakes less often while paused or when its buffer is full.
- The animated "now playing" bars no longer force a page re-layout on every frame.

### Added
- **Open with Mono**: audio files passed to Mono (from *Open with*, dragging onto the app, or the command line) start playing straight away.
- **Benchmark script** (`scripts/bench.ps1`): compares launch time, memory, CPU and size on disk against AIMP, VLC and Spotify if they're installed. Results for this release are in `docs/bench-results.json`.

### Fixed
- Mono kept reopening a folder at launch after it had been removed from the watched folders. It now opens the first watched folder instead.

### Documentation
- New README for listeners: what Mono does, screenshots, a benchmark comparison and keyboard shortcuts. Build, release and project notes moved to `docs/DEVELOPMENT.md`.

## [0.2.0] - 2026-11-22

### Changed
- The waveform is now the seek bar itself: an always-visible, symmetrical amplitude envelope (48 px) replaces the thin bar and hover pop-out. Click or drag anywhere on it to scrub; hovering previews the jump and shows the target time. On track change the bars morph from the previous envelope to the new one in a left-to-right sweep.
- **App-wide themes** replace the deck-only skins: Zinc, Paper (light), Phosphor, Amber and Custom. Every UI colour is derived from three base colours (background, text, accent), so a theme applies consistently to the main window, dialogs, meters and the micro-deck. Theme changes and cover-accent changes cross-fade.
- **Custom theme**: pick background, text and accent colours with a colour picker or hex input; changes preview live. Choosing Custom the first time starts from the theme currently shown.
- Cover-art accent now works on light themes (darker accent) and is skipped for near-greyscale covers and for the Phosphor and Amber themes.
- Text on accent-coloured controls picks black or white for contrast automatically.
- **Micro-deck sizes itself** to its content: it shrinks when meters are turned off and grows when they are turned on. The title column is fixed-width so the deck doesn't jump between tracks, and the time readout no longer gets truncated by long artist names. The deck's right-click menu now offers *Theme* instead of *Skin*.

- Settings dialog is wider (672 px), with a fixed header and its own scroll area.
- Scrollbars are thin floating pills that brighten on hover and take the accent colour while dragged.
- Transport controls are centred under the waveform in a symmetric cluster (A / B · previous / play / next · tempo / repeat), with volume pinned right.
- Discord Rich Presence uses Mono's built-in Discord application, so users only flip the switch; the Settings field is now an optional override. The activity shows the `mono` art asset when the Discord app has one uploaded.

### Added
- **Automatic updates**: Mono checks GitHub Releases for a signed update shortly after launch and every six hours. When one is available a small version button appears in the title bar; clicking it downloads (with progress), installs and restarts. **Settings → Updates** shows the current version, a *Check now* button and a switch to turn automatic checks off. Updates are verified against the public key built into the app.
- **GitHub Actions**: `release.yml` builds Windows, macOS (Apple Silicon and Intel) and Linux installers from a `v*` tag, signs the update bundles, attaches them with an updater manifest to a release whose notes come from this changelog, and publishes it once every platform succeeds. `ci.yml` type-checks, builds the frontend and runs the Rust tests on Windows and Linux for every push to `main` and every pull request.
- **File-name fallback for untagged files**: when a file has no title or artist tag, Mono reads them from the file name (`Artist - Title`, `01 - Artist - Title`, `03. Title`, `07 Title`; en/em dashes and underscores handled; titles like `7 Rings` left intact). This also lets lyrics lookups work for untagged files. Saving in the tag drawer writes the guessed values as real tags.
- **Online metadata and cover art (iTunes Search API)**, all optional:
  - *Look up missing album and cover art* (Settings → Modules, off by default): for the playing track, shows iTunes artwork and fills album / year / genre on screen when the file lacks them. The accent colour follows the fetched art. Files are not modified.
  - Tag drawer **Look up**: lists iTunes matches with artwork, album, year, duration and a confidence dot; picking one fills the form and stages the 1200 px cover, and **Save** writes both into the file.
  - **Fill missing info online** (track list right-click): for every track in the crate missing album, cover or real tags, writes a confident match, filling only empty fields and embedding artwork where there is none. Paced at one lookup every ~3 s for iTunes' rate limit; progress shows in the list header and clicking it stops the run.
- **Glass and Frost themes** (dark and light): the window becomes translucent over the operating system's material (Mica on Windows 11, Acrylic on Windows 10, vibrancy on macOS), in both the main window and the micro-deck. Menus, dialogs, drawers and popovers get their own backdrop blur and a denser fill so text stays legible; a hairline edge keeps the window outline visible. Custom themes gain a *Translucent* switch to frost any colour scheme. Both windows are now created transparent so the effect can be switched on without a restart; Linux has no OS blur and shows the translucent tint only.
- **Fullscreen** (`F11`, the button in theater mode's top-right corner, or the command palette; `Esc` to leave): theater mode across the whole screen with only the cover art, title, lyrics and a thin seek line with elapsed / total time at the bottom (click to seek). The pointer hides after 2.5 s without movement. Play / pause, seek and other shortcuts keep working.
- **Lyric versions picker** (theater mode, top-right on hover; needs LRCLIB enabled): lists every LRCLIB version of the song with artist, album, length (highlighted when it matches the file) and timed / plain. Picking one pins it for that track, overriding embedded, `.lrc` and cached lyrics.
- **Lyric timing nudge** (theater mode): shift synced lyrics earlier or later in 0.25 s steps; click the readout to reset. Remembered per track.
- **Resizable layout**, remembered between launches; double-click any handle to reset:
  - Sidebar: drag its right edge (160–480 px).
  - Track list: every column (#, Title, Artist, Album, Gain, Time) has its own width, set by dragging its boundary in the header, which shows faint dividers. Time stays pinned to the right edge with spare space just before it; the list never scrolls sideways — drags are limited to the free room, and Title / Artist / Album shrink toward their minimums when the window narrows. Header and rows stay aligned regardless of the scrollbar.
  - Visualiser panel: drag its top edge (90 px up to 65% of the window height).
- **Resizable micro-deck**: drag any edge (up to 280 px tall). Cover art, buttons, text and meters scale with the window height, and the spectrum, scope and title share extra width. The size is remembered; toggling a meter still grows or shrinks the window by that meter's width.
- **Seek control setting** (Settings → Seek): choose the waveform or a plain thin bar. Both support click and drag scrubbing, hover preview, the time tooltip and the A–B loop band; the bar skips waveform decoding entirely.
- **Theater mode** (`F`, the microphone button, or click the cover art; `Esc` to leave): large cover art over a blurred, tinted backdrop of the same art, with title, artist and album.
- **Lyrics** in theater mode. Sources, in order: a sidecar `.lrc` next to the file, lyrics embedded in the tags, then [LRCLIB](https://lrclib.net) when *Download lyrics from LRCLIB* is enabled (off by default). Synced lyrics highlight the current line, auto-centre it (pausing for a few seconds after you scroll), and seek when a line is clicked; plain lyrics show as scrollable text. LRCLIB results and misses are cached in the app data folder so each track is looked up once; nothing is written into the music library.

### Fixed
- Release workflow: the draft release's id was read back from a listing that could miss a just-created draft, so builds ran without a release to upload to and the publish step failed with 404. The release is now created (or an existing draft for the tag reused) in a single API call that returns its id, and the job fails immediately if no id is available.
- Synced lyrics could come from a different cut of a song (e.g. the original instead of a remix), so the words were right but the timing ran early or late. Timed lyrics from LRCLIB are now only used automatically when that version's length is within 2 s of the file; otherwise the words are shown untimed. Lyrics cached under the old rules are looked up again.
- Visualiser could stay blank (all readouts at −∞) while audio played. Meter on/off requests from the UI could arrive at the engine out of order, leaving analysis switched off. Requests are now coalesced and sequence-numbered per window, stale ones are ignored, the UI re-asserts its state every few seconds, and closed windows release their claim automatically.
- Micro-deck right-click menu was clipped by the 64 px window; it is now a native menu (Skin and Meters submenus, Back to main window) that can extend past the deck.

## [0.1.0] - 2026-11-22

First working build.

### Added

#### Audio engine (Rust)
- Decoding via Symphonia for MP3, FLAC, WAV, Ogg Vorbis and AAC/M4A, with each file read fully into memory before playback.
- Lock-free output path: decode thread → ring buffer (~200 ms) → cpal device callback, with a ~4 ms gain ramp so pause and volume changes never click.
- **Gapless playback**: the next queue entry is loaded and its decoder opened ~6 s before the current track ends; at end-of-stream the pipeline switches source without flushing. LAME/iTunes encoder delay and padding are trimmed.
- Sample-accurate position reporting derived from frames the device has consumed, so the clock stays correct across gapless transitions and tempo changes.
- **ReplayGain**: reads `REPLAYGAIN_TRACK_*` / `REPLAYGAIN_ALBUM_*` tags; track, album or off, with pre-amp and peak-based clip protection.
- **A–B loop**: seamless, sample-accurate wrap handled in the decoder (no buffer flush at the loop point).
- **Independent tempo and pitch** (0.5×–2×, ±12 semitones) via a vendored build of Signalsmith Stretch.
- Automatic resampling to the device rate (rubato FFT resampler).
- Output stream recovers automatically when the audio device changes or disappears.

#### Library
- **Directory-native crates**: watched folders, their sub-folders and `.m3u` / `.m3u8` files appear as crates. Nothing is imported or copied.
- File-system watcher keeps crates and the open track list current.
- Background metadata indexer feeding the command palette.
- Save any crate as an `.m3u8` playlist (relative paths).
- Listening history (JSON Lines in the app data folder) with *Last 7 days* / *Last 30 days* views.

#### Interface
- Main window: crate sidebar, now-playing header with cover art and a live spec readout (bitrate, sample rate, bit depth, channels, format, applied ReplayGain), track list with per-track gain column.
- UI accent derived from the current cover art (OKLCH), with a toggle to keep the default.
- **Seek bar with pop-out waveform**: a thin bar at rest; on hover a pre-rendered amplitude waveform rises from the cursor, lingers ~0.7 s after the pointer leaves, and supports click and drag scrubbing. Loop regions are drawn on both.
- **Command palette** (`Ctrl+K` or `/`): fuzzy search across tracks, crates and commands.
- **Tag drawer**: edit title, artist, album, album artist, genre, year, track / total and disc; replace or remove embedded cover art; renumber a crate in its current order.
- **Visualiser panel**: log-frequency spectrum, triggered oscilloscope, stereo peak meters with hold, and BS.1770 momentary / short-term LUFS. Analysis runs only while a meter is on screen.
- **Micro-deck**: frameless always-on-top strip with transport, progress line, spectrum, scope, peak and LUFS meters. Skins: Zinc, Cover, Phosphor, Amber. Meters and skin can be changed from its right-click menu.
- **Discord Rich Presence** (optional, off by default): shows the current track as a *Listening* activity using your own Discord application ID.
- Settings: watched folders, ReplayGain mode and pre-amp, cover accent, deck skin, history and Discord modules.
- Keyboard: `Space` play/pause, `←/→` seek ±5 s (`Shift` ±30 s), `↑/↓` + `Enter` browse and play, `[` / `]` / `\` loop A / B / clear, `0` reset tempo and pitch, `N` / `P` next / previous, `R` repeat, `V` visualiser, `M` micro-deck, `T` tags, `Ctrl+,` settings.
