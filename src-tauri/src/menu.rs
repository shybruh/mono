//! The macOS menu bar. Each item's id goes to the main window as a `menu`
//! event and the page runs the matching action, so the menu and the in-app
//! buttons share one code path. Items with shortcuts (⌘, ⌘K ⌘O ⌘I ⌘S ⌘R ⌃⌘F)
//! only use ⌘ combinations: single-key shortcuts stay with the page, where
//! they're skipped while typing.
//!
//! It builds on every desktop platform so `cargo check` covers it, but only
//! macOS installs it: Windows and Linux windows have no menu bar.
#![cfg_attr(not(target_os = "macos"), allow(dead_code))]

use tauri::menu::{
    AboutMetadata, Menu, MenuEvent, MenuItem, PredefinedMenuItem, Submenu, HELP_SUBMENU_ID, WINDOW_SUBMENU_ID,
};
use tauri::{AppHandle, Emitter, Wry};

/// Ids carry a prefix so they can't be mistaken for the tray menu's.
const PREFIX: &str = "menu:";
const REPO: &str = "https://github.com/shybruh/mono";

fn item(app: &AppHandle, id: &str, text: &str, keys: Option<&str>) -> tauri::Result<MenuItem<Wry>> {
    MenuItem::with_id(app, format!("{PREFIX}{id}"), text, true, keys)
}

pub fn build(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let sep = || PredefinedMenuItem::separator(app);
    let about = AboutMetadata {
        name: Some("mono".into()),
        version: Some(app.package_info().version.to_string()),
        website: Some(REPO.into()),
        ..Default::default()
    };

    let mono = Submenu::with_items(
        app,
        "mono",
        true,
        &[
            &PredefinedMenuItem::about(app, Some("About mono"), Some(about))?,
            &sep()?,
            &item(app, "settings", "Settings…", Some("CmdOrCtrl+,"))?,
            &sep()?,
            &PredefinedMenuItem::services(app, None)?,
            &sep()?,
            &PredefinedMenuItem::hide(app, Some("Hide mono"))?,
            &PredefinedMenuItem::hide_others(app, None)?,
            &PredefinedMenuItem::show_all(app, None)?,
            &sep()?,
            // Not the predefined Quit, which would skip saving the session.
            &item(app, "quit", "Quit mono", Some("CmdOrCtrl+Q"))?,
        ],
    )?;

    let file = Submenu::with_items(
        app,
        "File",
        true,
        &[
            &item(app, "folder", "Add Folder…", Some("CmdOrCtrl+O"))?,
            &item(app, "smart", "New Smart Crate", None)?,
            &sep()?,
            &item(app, "palette", "Search…", Some("CmdOrCtrl+K"))?,
            &sep()?,
            &PredefinedMenuItem::close_window(app, None)?,
        ],
    )?;

    // Text fields need these for ⌘C, ⌘V and the rest to work at all.
    let edit = Submenu::with_items(
        app,
        "Edit",
        true,
        &[
            &PredefinedMenuItem::undo(app, None)?,
            &PredefinedMenuItem::redo(app, None)?,
            &sep()?,
            &PredefinedMenuItem::cut(app, None)?,
            &PredefinedMenuItem::copy(app, None)?,
            &PredefinedMenuItem::paste(app, None)?,
            &PredefinedMenuItem::select_all(app, None)?,
        ],
    )?;

    let view = Submenu::with_items(
        app,
        "View",
        true,
        &[
            &item(app, "layout", "Track List / Album Grid", None)?,
            &item(app, "viz", "Visualiser", None)?,
            &item(app, "theater", "Theater and Lyrics", None)?,
            &sep()?,
            &item(app, "queue", "Up Next", None)?,
            &item(app, "eq", "Equalizer", None)?,
            &sep()?,
            &item(app, "fullscreen", "Full Screen", Some("Ctrl+Cmd+F"))?,
        ],
    )?;

    let playback = Submenu::with_items(
        app,
        "Playback",
        true,
        &[
            &item(app, "toggle", "Play / Pause", None)?,
            &item(app, "next", "Next", None)?,
            &item(app, "prev", "Previous", None)?,
            &sep()?,
            &item(app, "shuffle", "Shuffle", Some("CmdOrCtrl+S"))?,
            &item(app, "repeat", "Repeat", Some("CmdOrCtrl+R"))?,
            &sep()?,
            &item(app, "loopA", "Set Loop Start", None)?,
            &item(app, "loopB", "Set Loop End", None)?,
            &item(app, "loopClear", "Clear Loop", None)?,
            &item(app, "resetFx", "Reset Tempo, Pitch and Reverb", None)?,
            &sep()?,
            &item(app, "like", "Like", None)?,
            &item(app, "tags", "Edit Tags…", Some("CmdOrCtrl+I"))?,
            &item(app, "analyse", "Analyse BPM and Key", None)?,
        ],
    )?;

    let window = Submenu::with_id_and_items(
        app,
        WINDOW_SUBMENU_ID,
        "Window",
        true,
        &[
            &PredefinedMenuItem::minimize(app, None)?,
            &PredefinedMenuItem::maximize(app, Some("Zoom"))?,
            &sep()?,
            &item(app, "deck", "Micro-deck", None)?,
        ],
    )?;

    let help = Submenu::with_id_and_items(
        app,
        HELP_SUBMENU_ID,
        "Help",
        true,
        &[
            &item(app, "github", "mono on GitHub", None)?,
            &item(app, "issue", "Report an Issue", None)?,
        ],
    )?;

    Menu::with_items(app, &[&mono, &file, &edit, &view, &playback, &window, &help])
}

pub fn on_event(app: &AppHandle, e: MenuEvent) {
    let Some(id) = e.id.as_ref().strip_prefix(PREFIX) else { return };
    match id {
        "quit" => crate::shutdown_and_exit(app),
        "github" => open_url(REPO),
        "issue" => open_url(&format!("{REPO}/issues/new")),
        _ => {
            let _ = app.emit_to("main", "menu", id);
        }
    }
}

fn open_url(url: &str) {
    #[cfg(target_os = "macos")]
    let _ = std::process::Command::new("open").arg(url).spawn();
    #[cfg(not(target_os = "macos"))]
    let _ = url;
}

/// Replaces Tauri's default macOS menu.
#[cfg(target_os = "macos")]
pub fn install(app: &AppHandle) {
    match build(app) {
        Ok(menu) => {
            if let Err(e) = app.set_menu(menu) {
                eprintln!("menu: {e}");
            }
            app.on_menu_event(on_event);
        }
        Err(e) => eprintln!("menu: {e}"),
    }
}
