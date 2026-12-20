//! The film's headless grid (`src/bin/film.rs`), its seed formula and its texts
//! (`content/film.<lang>.toml`).
use crate::graph::Graph;
use crate::spread::{Role, SeedMode, Spread, cascade, role_dot, start_set};
use serde::{Deserialize, Serialize};

/// The one network per kind that the film shows.
pub const FILM_NET_SEED: u64 = 1;
/// Spreading probabilities of the film sweep.
pub const FILM_PS: [f64; 15] = [
    0.01, 0.02, 0.03, 0.05, 0.07, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.7, 1.0,
];
/// Delays of the film sweep.
pub const FILM_DS: [u32; 2] = [1, 3];
/// Runs per network, role, θ-setting, p and d.
pub const FILM_RUNS: u64 = 200;
/// Threshold and start set: a single dot at θ = 1, the neighbourhood above.
pub const FILM_THETAS: [(u32, SeedMode); 3] = [
    (1, SeedMode::Dot),
    (2, SeedMode::Neighbourhood),
    (3, SeedMode::Neighbourhood),
];

/// Seed of one run, as in the spread sweep.
pub fn run_seed(net_seed: u64, run: u64) -> u64 {
    net_seed * 1_000_003 + run
}

/// One film run: the role's dot, the start set and the cascade, all seeded by
/// `run_seed(net_seed, run)`. Returns (dot, start set, cascade).
#[allow(clippy::too_many_arguments)]
pub fn film_run(
    g: &Graph,
    role: Role,
    p: f64,
    theta: u32,
    d: u32,
    mode: SeedMode,
    net_seed: u64,
    run: u64,
) -> (u32, Vec<u32>, Spread) {
    let seed = run_seed(net_seed, run);
    let dot = role_dot(g, role, seed);
    let start = start_set(g, dot, mode, seed);
    let s = cascade(g, &start, p, theta, d, seed);
    (dot, start, s)
}

/// The film in one language: page texts, scenes, and the links after the last scene.
#[derive(Debug, Serialize, Deserialize)]
pub struct Film {
    pub title: String,
    pub lead: String,
    pub play: String,
    pub mute: String,
    pub unmute: String,
    pub replay: String,
    pub scenes: Vec<Scene>,
    pub closing_links: Vec<Link>,
}

/// One scene. The voice reads `narration` (one caption per entry), then `insight`.
#[derive(Debug, Serialize, Deserialize)]
pub struct Scene {
    pub id: String,
    pub title: String,
    pub narration: Vec<String>,
    pub insight: String,
    /// One run on the stage.
    pub model: Option<ModelSetting>,
    /// Several runs side by side.
    pub panels: Option<Vec<ModelSetting>>,
    /// Many runs of one setting as dots (θ = 1, single-dot start).
    pub luck: Option<LuckSetting>,
    /// Findings from published studies, in order of appearance.
    #[serde(default)]
    pub reality: Vec<Reality>,
}

/// One run of the film grid: `kind` in KINDS, `role` in ROLES, `mode` "dot" or "neighbourhood".
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ModelSetting {
    pub kind: String,
    pub role: String,
    pub p: f64,
    pub theta: u32,
    pub d: u32,
    pub mode: String,
    pub run: u64,
}

/// Runs 0..runs of one θ = 1, single-dot setting.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct LuckSetting {
    pub kind: String,
    pub role: String,
    pub p: f64,
    pub d: u32,
    pub runs: u32,
}

/// A reality card. `figure` is empty when the paper's text gives no number to show.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Reality {
    pub figure: String,
    pub label: String,
    pub source: String,
    pub doi: String,
    pub url: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Link {
    pub label: String,
    pub href: String,
}

pub fn texts(lang: &str) -> Film {
    let src = match lang {
        "de" => include_str!("../content/film.de.toml"),
        "en" => include_str!("../content/film.en.toml"),
        _ => panic!("unknown language {lang}"),
    };
    toml::from_str(src).unwrap_or_else(|e| panic!("content/film.{lang}.toml: {e}"))
}

/// Write what the voice reads: `<dir>/<lang>/<scene-id>.txt` holds the scene's narration joined
/// with spaces, then its insight. Older `.txt` files go first, so a removed scene leaves no text
/// (and `make voice` no mp3) behind.
pub fn write_narration(dir: &std::path::Path) -> std::io::Result<()> {
    for lang in crate::explain::LANGS {
        let out = dir.join(lang);
        std::fs::create_dir_all(&out)?;
        for e in std::fs::read_dir(&out)? {
            let path = e?.path();
            if path.extension().is_some_and(|x| x == "txt") {
                std::fs::remove_file(path)?;
            }
        }
        for s in texts(lang).scenes {
            let text = format!("{} {}\n", s.narration.join(" "), s.insight);
            std::fs::write(out.join(format!("{}.txt", s.id)), text)?;
        }
    }
    Ok(())
}
