//! The film's texts (content/film.{de,en}.toml): both languages tell the same scenes, every model
//! setting lies on the headless film grid, and every reality card cites a reference in the bib.
use network_success_sim::explain::LANGS;
use network_success_sim::film::{
    FILM_DS, FILM_PS, FILM_RUNS, FILM_THETAS, Film, ModelSetting, Scene, texts, write_narration,
};
use network_success_sim::spread::{ROLES, SeedMode};
use network_success_sim::structures::KINDS;
use std::fs;

fn read(path: &str) -> String {
    fs::read_to_string(format!("{}/{path}", env!("CARGO_MANIFEST_DIR")))
        .unwrap_or_else(|e| panic!("{path}: {e}"))
}

fn films() -> Vec<(&'static str, Film)> {
    LANGS.iter().map(|&l| (l, texts(l))).collect()
}

fn model_settings(f: &Film) -> Vec<(&str, &ModelSetting)> {
    f.scenes
        .iter()
        .flat_map(|s| {
            s.model
                .iter()
                .chain(s.panels.iter().flatten())
                .map(move |m| (s.id.as_str(), m))
        })
        .collect()
}

fn on_grid(p: f64, d: u32, kind: &str, role: &str) -> bool {
    FILM_PS.iter().any(|&q| (q - p).abs() < 1e-9)
        && FILM_DS.contains(&d)
        && KINDS.contains(&kind)
        && ROLES.contains(&role)
}

#[test]
fn same_scenes_both_languages() {
    let de = texts("de");
    let en = texts("en");
    let ids = |f: &Film| f.scenes.iter().map(|s| s.id.clone()).collect::<Vec<_>>();
    assert_eq!(ids(&de), ids(&en));
    for (a, b) in de.scenes.iter().zip(&en.scenes) {
        assert_eq!(a.model, b.model, "{}", a.id);
        assert_eq!(a.panels, b.panels, "{}", a.id);
        assert_eq!(a.luck, b.luck, "{}", a.id);
        // ui/src/lib/film.js REALITY_CAPTIONS picks narration lines by index
        assert_eq!(a.narration.len(), b.narration.len(), "{}", a.id);
        let cards = |s: &Scene| {
            s.reality.iter().map(|r| (r.doi.clone(), r.figure.clone(), r.url.clone())).collect::<Vec<_>>()
        };
        assert_eq!(cards(a), cards(b), "{}", a.id);
    }
}

#[test]
fn every_scene_shows_something_and_speaks() {
    for (lang, f) in films() {
        assert!(!f.scenes.is_empty(), "{lang}");
        for s in &f.scenes {
            assert!(!s.title.is_empty(), "{lang} {}", s.id);
            assert!(!s.narration.is_empty(), "{lang} {}", s.id);
            assert!(s.narration.iter().all(|n| !n.trim().is_empty()), "{lang} {}", s.id);
            assert!(
                !(s.model.is_some() && s.panels.is_some()),
                "{lang} {}: model and panels",
                s.id
            );
        }
    }
}

#[test]
fn settings_lie_on_the_film_grid() {
    for (lang, f) in films() {
        for (id, m) in model_settings(&f) {
            let mode = SeedMode::parse(&m.mode)
                .unwrap_or_else(|| panic!("{lang} {id}: mode {}", m.mode));
            assert!(on_grid(m.p, m.d, &m.kind, &m.role), "{lang} {id}: {m:?}");
            assert!(FILM_THETAS.contains(&(m.theta, mode)), "{lang} {id}: {m:?}");
            assert!(m.run < FILM_RUNS, "{lang} {id}: {m:?}");
        }
        for s in &f.scenes {
            if let Some(l) = &s.luck {
                assert!(on_grid(l.p, l.d, &l.kind, &l.role), "{lang} {}: {l:?}", s.id);
                assert!(l.runs > 0 && u64::from(l.runs) <= FILM_RUNS, "{lang} {}: {l:?}", s.id);
            }
        }
    }
}

#[test]
fn dot_mode_only_at_theta_1() {
    for (lang, f) in films() {
        for (id, m) in model_settings(&f) {
            if m.mode == "dot" {
                assert_eq!(m.theta, 1, "{lang} {id}");
            }
        }
    }
}

#[test]
fn every_scene_has_an_insight() {
    for (lang, f) in films() {
        for s in &f.scenes {
            let n = s.insight.chars().count();
            assert!(n > 0 && n <= 140, "{lang} {}: insight has {n} chars", s.id);
        }
    }
}

#[test]
fn reality_dois_are_in_bib() {
    let bib = read("analysis/references.bib").to_lowercase();
    for (lang, f) in films() {
        for s in &f.scenes {
            for r in &s.reality {
                assert!(!r.doi.is_empty(), "{lang} {}: card without doi", s.id);
                assert!(
                    bib.contains(&format!("{{{}}}", r.doi.to_lowercase())),
                    "{lang} {}: {} not in references.bib",
                    s.id,
                    r.doi
                );
                assert_eq!(r.url, format!("https://doi.org/{}", r.doi), "{lang} {}", s.id);
                assert!(!r.label.is_empty() && !r.source.is_empty(), "{lang} {}", s.id);
            }
        }
    }
}

/// Closing links go to the spreading page or to a section of the spreading report, in the
/// film's language; report anchors must exist there.
#[test]
fn closing_links_land() {
    for (lang, f) in films() {
        assert!(!f.closing_links.is_empty(), "{lang}");
        let report = if lang == "de" { "reports/spread.html" } else { "reports/en/spread.html" };
        let qmd = if lang == "de" {
            read("analysis/spread.qmd")
        } else {
            read(&format!("analysis/{lang}/spread.qmd"))
        };
        for l in &f.closing_links {
            assert!(!l.label.is_empty(), "{lang} {}", l.href);
            if let Some(rest) = l.href.strip_prefix(report) {
                let anchor = rest.strip_prefix('#').expect("report link with anchor");
                assert!(qmd.contains(&format!("{{#{anchor}}}")), "{lang}: no anchor {anchor}");
            } else {
                let kind = l
                    .href
                    .strip_prefix(&format!("{lang}/spreading/"))
                    .and_then(|k| k.strip_suffix('/'))
                    .unwrap_or_else(|| panic!("{lang}: unknown link {}", l.href));
                assert!(KINDS.contains(&kind), "{lang}: {}", l.href);
            }
        }
    }
}

#[test]
fn narration_export_writes_one_file_per_scene() {
    let dir = std::env::temp_dir().join(format!("film-narration-{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    write_narration(&dir).unwrap();
    for (lang, film) in films() {
        for s in &film.scenes {
            let got = fs::read_to_string(dir.join(lang).join(format!("{}.txt", s.id))).unwrap();
            assert_eq!(got, format!("{} {}\n", s.narration.join(" "), s.insight), "{lang}/{}", s.id);
        }
        assert_eq!(fs::read_dir(dir.join(lang)).unwrap().count(), film.scenes.len());
    }
    fs::remove_dir_all(&dir).unwrap();
}

#[test]
fn narration_export_drops_stale_texts_only() {
    let dir = std::env::temp_dir().join(format!("film-narration-stale-{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    for lang in LANGS {
        fs::create_dir_all(dir.join(lang)).unwrap();
        fs::write(dir.join(lang).join("removed-scene.txt"), "old\n").unwrap();
        fs::write(dir.join(lang).join("notes.md"), "keep\n").unwrap();
    }
    write_narration(&dir).unwrap();
    for (lang, film) in films() {
        assert!(!dir.join(lang).join("removed-scene.txt").exists(), "{lang}: stale text left");
        assert!(dir.join(lang).join("notes.md").exists(), "{lang}: non-text file removed");
        assert_eq!(fs::read_dir(dir.join(lang)).unwrap().count(), film.scenes.len() + 1);
    }
    fs::remove_dir_all(&dir).unwrap();
}
