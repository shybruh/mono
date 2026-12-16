use std::path::PathBuf;

use anyhow::Result;
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};

use crate::audio::Repeat;

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase", default)]
pub struct Config {
    pub roots: Vec<String>,
    pub volume: f32,
    pub rg_mode: String,
    pub rg_preamp: f32,
    pub repeat: Repeat,
    pub history: bool,
    pub discord: bool,
    pub discord_app_id: String,
    /// Show album art (from iTunes) in the Discord status.
    pub discord_art: bool,
    pub theme: String,
    pub custom_theme: CustomTheme,
    pub deck_meters: Vec<String>,
    pub viz_open: bool,
    pub viz_meters: Vec<String>,
    pub cover_accent: bool,
    pub lyrics_online: bool,
    /// Look up missing album / cover art on iTunes for the playing track.
    pub meta_online: bool,
    /// Smart crate definitions (owned by the UI; evaluated by `smart_tracks`).
    pub smart_crates: serde_json::Value,
    /// Custom sub-folder order (owned by the UI): `{ parentPath: [childPath, ...] }`.
    pub crate_order: serde_json::Value,
    pub eq: crate::audio::dsp::EqSettings,
    /// Saved equaliser presets (owned by the UI): `[{ name, preamp, bands }]`.
    pub eq_presets: serde_json::Value,
    /// Headphone crossfeed amount, 0 (off) to 1.
    pub crossfeed: f32,
    /// Crossfade between tracks in seconds; 0 = gapless.
    pub crossfade: f32,
    /// Reopen the last queue / position and resume long tracks.
    pub resume: bool,
    /// Check GitHub Releases for signed updates in the background.
    pub auto_update: bool,
    /// "waveform" or "bar".
    pub seek_style: String,
    /// What shuffle draws from: "crate" (the list you played from) or
    /// "library" (every watched folder).
    pub shuffle_scope: String,
    /// Keep running in the system tray when the main window is closed.
    pub tray: bool,
    /// The OS material (Mica / Acrylic) behind a translucent window.
    pub translucent: bool,
    /// "mica" or "acrylic".
    pub material: String,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            roots: Vec::new(),
            volume: 0.8,
            rg_mode: "track".into(),
            rg_preamp: 0.0,
            repeat: Repeat::Off,
            history: true,
            discord: false,
            discord_app_id: String::new(),
            discord_art: true,
            theme: "black".into(),
            custom_theme: CustomTheme::default(),
            deck_meters: vec!["spectrum".into(), "peak".into(), "lufs".into(), "cover".into()],
            viz_open: false,
            viz_meters: vec!["spectrum".into(), "scope".into(), "peak".into(), "lufs".into()],
            cover_accent: true,
            lyrics_online: false,
            meta_online: false,
            auto_update: true,
            resume: true,
            smart_crates: serde_json::Value::Array(Vec::new()),
            crate_order: serde_json::Value::Object(Default::default()),
            eq: Default::default(),
            eq_presets: serde_json::Value::Array(Vec::new()),
            crossfeed: 0.0,
            crossfade: 0.0,
            seek_style: "waveform".into(),
            shuffle_scope: "crate".into(),
            tray: false,
            translucent: false,
            material: "mica".into(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(default)]
pub struct CustomTheme {
    pub bg: String,
    pub fg: String,
    pub accent: String,
    /// Before 0.9: translucency for Custom only. Read once, then moved to
    /// `Config::translucent`.
    #[serde(skip_serializing)]
    pub glass: bool,
}

impl Default for CustomTheme {
    fn default() -> Self {
        Self { bg: "#09090b".into(), fg: "#e4e4e7".into(), accent: "#a78bfa".into(), glass: false }
    }
}

/// Before 0.9 there were seven themes, two of them translucent ("glass",
/// "frost"). They map onto Black / White, with translucency as its own setting.
fn migrate(mut c: Config) -> Config {
    let (theme, glass) = match c.theme.as_str() {
        "zinc" | "phosphor" | "amber" => ("black", false),
        "paper" => ("white", false),
        "glass" => ("black", true),
        "frost" => ("white", true),
        "custom" => ("custom", c.custom_theme.glass),
        _ => return c,
    };
    c.theme = theme.into();
    c.translucent |= glass;
    c.custom_theme.glass = false;
    c
}

pub struct ConfigStore {
    path: PathBuf,
    cfg: Mutex<Config>,
}

impl ConfigStore {
    pub fn load(dir: PathBuf) -> Self {
        let path = dir.join("config.json");
        let cfg = std::fs::read_to_string(&path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .map(migrate)
            .unwrap_or_default();
        Self { path, cfg: Mutex::new(cfg) }
    }

    pub fn get(&self) -> Config {
        self.cfg.lock().clone()
    }

    /// Shallow-merges `patch` (camelCase keys) into the config and persists it.
    pub fn update(&self, patch: serde_json::Value) -> Result<(Config, Config)> {
        let mut guard = self.cfg.lock();
        let before = guard.clone();
        let mut value = serde_json::to_value(&*guard)?;
        if let (Some(obj), Some(p)) = (value.as_object_mut(), patch.as_object()) {
            for (k, v) in p {
                obj.insert(k.clone(), v.clone());
            }
        }
        let next: Config = serde_json::from_value(value)?;
        *guard = next.clone();
        drop(guard);
        self.save(&next)?;
        Ok((before, next))
    }

    fn save(&self, cfg: &Config) -> Result<()> {
        if let Some(dir) = self.path.parent() {
            std::fs::create_dir_all(dir)?;
        }
        let tmp = self.path.with_extension("json.tmp");
        std::fs::write(&tmp, serde_json::to_vec_pretty(cfg)?)?;
        std::fs::rename(tmp, &self.path)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn load(json: &str) -> Config {
        migrate(serde_json::from_str(json).unwrap())
    }

    #[test]
    fn old_themes_map_to_black_white_and_translucency() {
        let c = load(r#"{"theme":"glass"}"#);
        assert_eq!((c.theme.as_str(), c.translucent), ("black", true));
        let c = load(r#"{"theme":"frost"}"#);
        assert_eq!((c.theme.as_str(), c.translucent), ("white", true));
        let c = load(r#"{"theme":"phosphor"}"#);
        assert_eq!((c.theme.as_str(), c.translucent), ("black", false));
        let c = load(r##"{"theme":"custom","customTheme":{"bg":"#101010","fg":"#eeeeee","accent":"#ff0000","glass":true}}"##);
        assert_eq!((c.theme.as_str(), c.translucent, c.custom_theme.bg.as_str()), ("custom", true, "#101010"));
        assert!(!serde_json::to_string(&c).unwrap().contains("glass"));
        let c = load(r#"{"theme":"white","translucent":true,"material":"acrylic"}"#);
        assert_eq!((c.theme.as_str(), c.translucent, c.material.as_str()), ("white", true, "acrylic"));
    }
}
