//! Smart crates: saved rules evaluated against the whole library.

use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

use std::collections::HashMap;

use crate::meta::TrackMeta;
use crate::stats::Stat;

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Rule {
    /// title, artist, album, albumArtist, genre, year, bpm, key, format,
    /// bitrate, duration (minutes), added (days ago), folder, liked (1 or 0),
    /// rating (stars), plays, played (days since the last play).
    pub field: String,
    /// contains, is, isNot, startsWith, gt, lt, between, within, notWithin.
    pub op: String,
    pub value: String,
    #[serde(default)]
    pub value2: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct SmartDef {
    pub rules: Vec<Rule>,
    #[serde(default = "yes")]
    pub match_all: bool,
    #[serde(default)]
    pub limit: Option<usize>,
    /// Which tracks come first (and survive the limit): added (newest),
    /// plays (most played), rating (highest rated), played (most recently)
    /// or liked (most recently liked).
    #[serde(default)]
    pub order: Option<String>,
}

fn yes() -> bool {
    true
}

fn text_of(m: &TrackMeta, field: &str) -> Option<String> {
    Some(match field {
        "title" => m.title.clone(),
        "artist" => m.artist.clone()?,
        "album" => m.album.clone()?,
        "albumArtist" => m.album_artist.clone()?,
        "genre" => m.genre.clone()?,
        "key" => m.key.clone()?,
        "format" => m.format.clone(),
        "folder" => std::path::Path::new(&m.path).parent()?.to_string_lossy().into_owned(),
        _ => return None,
    })
}

const NUMERIC: [&str; 9] = ["year", "bpm", "bitrate", "duration", "added", "liked", "rating", "plays", "played"];

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

fn number_of(m: &TrackMeta, st: &Stat, field: &str) -> Option<f64> {
    match field {
        "liked" => Some(if st.liked { 1.0 } else { 0.0 }),
        "rating" => Some(f64::from(st.rating)),
        "plays" => Some(f64::from(st.plays)),
        // Never played counts as played infinitely long ago.
        "played" => Some(if st.last_played > 0 {
            now().saturating_sub(st.last_played) as f64 / 86_400.0
        } else {
            f64::INFINITY
        }),
        "year" => m.year.map(f64::from),
        "bpm" => m.bpm.map(f64::from),
        "bitrate" => m.bitrate.map(f64::from),
        "duration" => Some(m.duration / 60.0),
        "added" => (m.mtime > 0).then(|| now().saturating_sub(m.mtime) as f64 / 86_400.0),
        _ => None,
    }
}

fn matches(m: &TrackMeta, st: &Stat, r: &Rule) -> bool {
    let v = r.value.trim().to_lowercase();
    if let Some(n) = number_of(m, st, &r.field) {
        let a: f64 = r.value.trim().parse().unwrap_or(f64::NAN);
        let b: f64 = r.value2.as_deref().and_then(|s| s.trim().parse().ok()).unwrap_or(f64::NAN);
        return match r.op.as_str() {
            "is" => (n - a).abs() < 0.5,
            "isNot" => (n - a).abs() >= 0.5,
            "gt" => n > a,
            "lt" => n < a,
            "between" => n >= a.min(b) && n <= a.max(b),
            // "added / played in the last N days", and its opposite
            "within" => n <= a,
            "notWithin" => n > a,
            _ => false,
        };
    }
    if NUMERIC.contains(&r.field.as_str()) {
        // Numeric field the track doesn't have: only "is not" can match.
        return r.op == "isNot";
    }
    let t = text_of(m, &r.field).unwrap_or_default().to_lowercase();
    match r.op.as_str() {
        "contains" => t.contains(&v),
        "is" => t == v,
        "isNot" => t != v,
        "startsWith" => t.starts_with(&v),
        _ => false,
    }
}

pub fn filter(def: &SmartDef, metas: Vec<TrackMeta>, stats: &HashMap<String, Stat>) -> Vec<TrackMeta> {
    let rules: Vec<&Rule> = def.rules.iter().filter(|r| !r.field.is_empty()).collect();
    let none = Stat::default();
    let stat = |m: &TrackMeta| *stats.get(&m.path).unwrap_or(&none);
    let mut out: Vec<TrackMeta> = metas
        .into_iter()
        .filter(|m| {
            if rules.is_empty() {
                return true;
            }
            let st = stat(m);
            if def.match_all {
                rules.iter().all(|r| matches(m, &st, r))
            } else {
                rules.iter().any(|r| matches(m, &st, r))
            }
        })
        .collect();
    // Newest first unless the crate asks otherwise, ties newest first.
    out.sort_by(|a, b| {
        let (sa, sb) = (stat(a), stat(b));
        let first = match def.order.as_deref() {
            Some("plays") => sb.plays.cmp(&sa.plays),
            Some("rating") => sb.rating.cmp(&sa.rating).then(sb.liked.cmp(&sa.liked)),
            Some("played") => sb.last_played.cmp(&sa.last_played),
            Some("liked") => sb.liked_at.cmp(&sa.liked_at),
            _ => std::cmp::Ordering::Equal,
        };
        first.then(b.mtime.cmp(&a.mtime))
    });
    if let Some(n) = def.limit.filter(|n| *n > 0) {
        out.truncate(n);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn track(genre: &str, bpm: f32) -> TrackMeta {
        TrackMeta { title: "x".into(), genre: Some(genre.into()), bpm: Some(bpm), ..Default::default() }
    }

    #[test]
    fn all_and_any() {
        let rules = vec![
            Rule { field: "genre".into(), op: "contains".into(), value: "house".into(), value2: None },
            Rule { field: "bpm".into(), op: "between".into(), value: "120".into(), value2: Some("128".into()) },
        ];
        let tracks = vec![track("Deep House", 124.0), track("Deep House", 140.0), track("Techno", 125.0)];
        let none = HashMap::new();
        let all = filter(&SmartDef { rules: rules.clone(), match_all: true, limit: None, order: None }, tracks.clone(), &none);
        assert_eq!(all.len(), 1);
        let any = filter(&SmartDef { rules, match_all: false, limit: None, order: None }, tracks, &none);
        assert_eq!(any.len(), 3);
    }

    #[test]
    fn liked_and_most_played() {
        let t = |p: &str| TrackMeta { path: p.into(), title: p.into(), ..Default::default() };
        let stats = HashMap::from([
            ("a".to_string(), Stat { liked: true, plays: 2, ..Default::default() }),
            ("b".to_string(), Stat { plays: 9, ..Default::default() }),
            ("c".to_string(), Stat { liked: true, plays: 5, ..Default::default() }),
        ]);
        let tracks = vec![t("a"), t("b"), t("c"), t("d")];
        let liked = Rule { field: "liked".into(), op: "is".into(), value: "1".into(), value2: None };
        let def = SmartDef { rules: vec![liked], match_all: true, limit: None, order: Some("plays".into()) };
        let out: Vec<String> = filter(&def, tracks.clone(), &stats).into_iter().map(|m| m.path).collect();
        assert_eq!(out, ["c", "a"]);
        let top = SmartDef { rules: vec![], match_all: true, limit: Some(2), order: Some("plays".into()) };
        let out: Vec<String> = filter(&top, tracks, &stats).into_iter().map(|m| m.path).collect();
        assert_eq!(out, ["b", "c"]);
        let stale = Rule { field: "played".into(), op: "notWithin".into(), value: "30".into(), value2: None };
        let def = SmartDef { rules: vec![stale], match_all: true, limit: None, order: None };
        assert_eq!(filter(&def, vec![t("a"), t("d")], &stats).len(), 2);
    }
}
