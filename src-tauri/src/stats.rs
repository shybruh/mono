//! Likes, star ratings and play counts, kept in Mono's data folder
//! (`stats.json`, keyed by file path) rather than in the music files.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Copy, Debug, Default, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Stat {
    #[serde(skip_serializing_if = "is_false")]
    pub liked: bool,
    /// Unix seconds of the like, for "most recently liked first".
    #[serde(skip_serializing_if = "is_zero_u64")]
    pub liked_at: u64,
    /// 0 (unrated) to 5 stars.
    #[serde(skip_serializing_if = "is_zero_u8")]
    pub rating: u8,
    #[serde(skip_serializing_if = "is_zero_u32")]
    pub plays: u32,
    /// Unix seconds of the last counted play.
    #[serde(skip_serializing_if = "is_zero_u64")]
    pub last_played: u64,
}

fn is_false(b: &bool) -> bool {
    !*b
}
fn is_zero_u8(n: &u8) -> bool {
    *n == 0
}
fn is_zero_u32(n: &u32) -> bool {
    *n == 0
}
fn is_zero_u64(n: &u64) -> bool {
    *n == 0
}

impl Stat {
    fn is_empty(&self) -> bool {
        *self == Stat::default()
    }
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

pub struct Stats {
    file: PathBuf,
    map: Mutex<HashMap<String, Stat>>,
}

impl Stats {
    pub fn load(data_dir: &Path) -> Self {
        let file = data_dir.join("stats.json");
        let map = std::fs::read_to_string(&file)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();
        Self { file, map: Mutex::new(map) }
    }

    pub fn all(&self) -> HashMap<String, Stat> {
        self.map.lock().unwrap().clone()
    }

    /// Changes one track's entry and saves; returns the new entry.
    pub fn update(&self, path: &str, f: impl FnOnce(&mut Stat)) -> anyhow::Result<Stat> {
        let mut map = self.map.lock().unwrap();
        let mut stat = map.get(path).copied().unwrap_or_default();
        f(&mut stat);
        if stat.is_empty() {
            map.remove(path);
        } else {
            map.insert(path.to_string(), stat);
        }
        let json = serde_json::to_string(&*map)?;
        // Write next to it, then swap, so a crash never leaves half a file.
        // The lock is held throughout, so saves land in order.
        let tmp = self.file.with_extension("json.tmp");
        std::fs::write(&tmp, json)?;
        std::fs::rename(&tmp, &self.file)?;
        Ok(stat)
    }

    pub fn set_liked(&self, path: &str, liked: bool) -> anyhow::Result<Stat> {
        let now = now();
        self.update(path, |s| {
            s.liked = liked;
            s.liked_at = if liked { now } else { 0 };
        })
    }

    pub fn add_play(&self, path: &str) -> anyhow::Result<Stat> {
        let now = now();
        self.update(path, |s| {
            s.plays += 1;
            s.last_played = now;
        })
    }
}
