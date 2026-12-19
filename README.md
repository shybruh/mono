<p align="center">
  <img src="docs/brand/mono.svg" alt="" width="96">
</p>

<h1 align="center">mono</h1>

<p align="center">
  A music player for local files.<br>
  <a href="https://github.com/shybruh/mono/releases/latest"><b>Download for Windows, macOS, Linux and Android</b></a>
</p>

<p align="center">
  <img src="docs/screenshots/theater.png" alt="Theater mode" width="820">
</p>

<table>
  <tr>
    <td><img src="docs/screenshots/main.png" alt="Main window"></td>
    <td><img src="docs/screenshots/equaliser.png" alt="Parametric equaliser"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/visualiser.png" alt="Visualiser"></td>
    <td><img src="docs/screenshots/settings.png" alt="Settings"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/palette.png" alt="Command palette"></td>
    <td><img src="docs/screenshots/deck.png" alt="Mini player"></td>
  </tr>
</table>

## Features

**Library**
- Folders are the library: sub-folders and playlists show up as crates, which you can reorder by dragging. Nothing to import, and changes on disk are picked up live.
- Smart crates built from rules, a sortable album grid, and search with `Ctrl+K`.
- Likes, 1–5 star ratings and play counts, a Liked crate, and smart-crate rules and sorting that use them. These are stored by Mono, not written to your files.
- Tag and cover-art editing, including several files at once. Untagged files get artist and title from the file name.
- Optional online lookup of album info and covers (iTunes), and of lyrics (LRCLIB).

**Playback**
- Gapless playback, crossfade and ReplayGain (track or album).
- Waveform seek bar, A–B loop, separate speed and pitch control, and reverb, with Nightcore and Slowed presets.
- Queue, Play next, shuffle, repeat, a sleep timer, and resume from the last position.
- Listening history.

**Sound**
- Parametric equaliser with up to 16 bands over a live analyser, presets and A/B compare.
- Headphone crossfeed.
- BPM and key detection, shown in Camelot or musical notation.

**Display**
- Theater mode with synced lyrics, a lyrics sync tool for timing your own, and eight full-screen visuals.
- Meters: spectrum, spectrogram, oscilloscope, vectorscope, peak and loudness.
- An always-on-top mini player that scales as you resize it.
- Black, White or custom themes, optionally translucent (Mica or Acrylic on Windows; tinted by the wallpaper on Android). The accent can follow the album art.
- Columns you choose and sort by.

**System**
- Media keys and the system media panel, with the cover.
- Optional system tray icon with playback controls.
- Can be the default player for audio files; opening a file sends it to the running instance.
- Discord status with album art.
- Signed automatic updates.

Formats: MP3, FLAC, WAV, OGG, M4A/AAC.

## Shortcuts

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `Space` | Play / pause | `E` | Equaliser |
| `←` `→` | Seek 5 s (`Shift`: 30 s) | `V` | Visualiser |
| `N` `P` | Next / previous | `F` | Theater |
| `Q` | Up next | `F11` | Fullscreen |
| `S` | Shuffle | `M` | Mini player |
| `R` | Repeat | `T` | Tags |
| `L` | Like | `Ctrl+K` | Search |
| `[` `]` `\` | Loop A / B / clear | `Ctrl+,` | Settings |
| `0` | Reset speed, pitch and reverb | | |

On a Mac, use `⌘` for `Ctrl`. The menu bar has the same actions, with `⌘S` for shuffle, `⌘R` for repeat, `⌘O` to add a folder, `⌘I` to edit tags and `⌃⌘F` for full screen.

## Performance

Same MP3 in each player, Ryzen 7 5700X3D, Windows 11:

| | Opens in | Memory | CPU | Size |
| --- | ---: | ---: | ---: | ---: |
| **mono** | **73 ms** | 141 MB | 0.28 % | **9 MB** |
| AIMP | 687 ms | 22 MB | 0.23 % | 72 MB |
| VLC | 299 ms | 25 MB | 0.24 % | 172 MB |
| Spotify | 973 ms | 844 MB | 3.33 % | 504 MB |

<sub>Memory and CPU while playing. Spotify was measured idle, since it can't open a local file from the command line. Script: <a href="scripts/bench.ps1"><code>scripts/bench.ps1</code></a>.</sub>

## Android

<p align="center">
  <img src="docs/screenshots/android-player.png" alt="Player with synced lyrics and meters" width="250">
  <img src="docs/screenshots/android-lyrics.png" alt="Full-screen lyrics" width="250">
  <img src="docs/screenshots/android-equaliser.png" alt="Equaliser" width="250">
</p>

The desktop player adapted to a phone: the player is the home screen, and crates are a swipe away.

- Background playback with notification and lock-screen controls. Works with headset and Bluetooth buttons, and pauses for calls and unplugged headphones.
- Starts with the Music folder. Other folders can be added from internal storage or an SD card.
- Synced lyrics under the cover or full screen, looked up online by default.
- Equaliser, crossfeed, crossfade, ReplayGain, speed, pitch and reverb.
- Likes and ratings. Long-press a song to queue it, rate it, edit its tags or detect BPM and key.
- Minimal background work while paused or with the screen off.
- In-app updates.

Requires Android 8+ on arm64. Install the `.apk` from the [latest release](https://github.com/shybruh/mono/releases/latest); later versions install over it.

## Notes

The Windows builds aren't code-signed, so SmartScreen may warn on first install (*More info → Run anyway*).

Building from source: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) · Changes: [CHANGELOG.md](CHANGELOG.md)

**AI disclosure:** Mono was built with help from AI models, Claude Opus 5.5 (Anthropic) and Qwen 3.8 (Alibaba), used for writing code and documentation.

**License:** [MIT](LICENSE). Includes [Signalsmith Stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch) (MIT).
