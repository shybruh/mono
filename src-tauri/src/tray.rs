//! The system tray icon, shown while "Run in system tray" is on. Closing the
//! main window then hides it instead of quitting.

use parking_lot::Mutex;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};

use crate::audio::Cmd;
use crate::AppState;

const ID: &str = "mono";

struct Items {
    now: MenuItem<Wry>,
    toggle: MenuItem<Wry>,
}

/// The current track, kept even while the tray is off so it starts up to date.
#[derive(Default)]
pub struct Tray {
    items: Mutex<Option<Items>>,
    track: Mutex<Option<String>>,
    playing: Mutex<bool>,
}

/// Brings Mono back: the mini player if it's open, otherwise the main window.
pub fn show(app: &AppHandle) {
    if let Some(deck) = app.get_webview_window("deck") {
        let _ = deck.show();
        let _ = deck.set_focus();
        return;
    }
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

fn send(app: &AppHandle, cmd: Cmd) {
    if let Some(state) = app.try_state::<AppState>() {
        state.player.send(cmd);
    }
}

/// Menu labels treat `&` as a shortcut marker on Windows.
fn label(s: &str) -> String {
    let s: String = if s.chars().count() > 60 { s.chars().take(59).chain(['…']).collect() } else { s.to_string() };
    if cfg!(windows) {
        s.replace('&', "&&")
    } else {
        s
    }
}

fn tooltip(track: Option<&str>) -> String {
    match track {
        // Windows cuts tooltips off at 127 characters.
        Some(t) => format!("mono · {t}").chars().take(127).collect(),
        None => "mono".into(),
    }
}

pub fn set_enabled(app: &AppHandle, on: bool) {
    let Some(tray) = app.try_state::<Tray>() else { return };
    if !on {
        tray.items.lock().take();
        app.remove_tray_by_id(ID);
        return;
    }
    if tray.items.lock().is_some() {
        return;
    }
    if let Err(e) = build(app, &tray) {
        eprintln!("tray: {e}");
    }
}

fn build(app: &AppHandle, tray: &Tray) -> tauri::Result<()> {
    let track = tray.track.lock().clone();
    let playing = *tray.playing.lock();
    let now = MenuItem::with_id(app, "now", label(track.as_deref().unwrap_or("Nothing playing")), false, None::<&str>)?;
    let toggle = MenuItem::with_id(app, "toggle", if playing { "Pause" } else { "Play" }, true, None::<&str>)?;
    let next = MenuItem::with_id(app, "next", "Next", true, None::<&str>)?;
    let prev = MenuItem::with_id(app, "prev", "Previous", true, None::<&str>)?;
    let open = MenuItem::with_id(app, "show", "Show mono", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(
        app,
        &[
            &now,
            &PredefinedMenuItem::separator(app)?,
            &toggle,
            &next,
            &prev,
            &PredefinedMenuItem::separator(app)?,
            &open,
            &quit,
        ],
    )?;
    let mut builder = TrayIconBuilder::with_id(ID)
        .tooltip(tooltip(track.as_deref()))
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| match e.id.as_ref() {
            "toggle" => send(app, Cmd::Toggle),
            "next" => send(app, Cmd::Next),
            "prev" => send(app, Cmd::Prev),
            "show" => show(app),
            "quit" => crate::shutdown_and_exit(app),
            _ => {}
        })
        .on_tray_icon_event(|icon, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                show(icon.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    *tray.items.lock() = Some(Items { now, toggle });
    Ok(())
}

/// Called from the integrations thread when the track changes.
pub fn track(app: &AppHandle, title: &str, artist: Option<&str>, playing: bool) {
    let Some(tray) = app.try_state::<Tray>() else { return };
    let text = match artist {
        Some(a) if !a.is_empty() => format!("{title} — {a}"),
        _ => title.to_string(),
    };
    *tray.track.lock() = Some(text.clone());
    if let Some(items) = &*tray.items.lock() {
        let _ = items.now.set_text(label(&text));
        if let Some(icon) = app.tray_by_id(ID) {
            let _ = icon.set_tooltip(Some(tooltip(Some(&text))));
        }
    }
    set_playing(app, playing);
}

pub fn set_playing(app: &AppHandle, playing: bool) {
    let Some(tray) = app.try_state::<Tray>() else { return };
    *tray.playing.lock() = playing;
    let items = tray.items.lock();
    if let Some(items) = &*items {
        let _ = items.toggle.set_text(if playing { "Pause" } else { "Play" });
    }
}
