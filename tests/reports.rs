//! Each report exists in German (analysis/<r>.qmd) and English (analysis/en/<r>.qmd), with the
//! same anchors and chunks; the code lives once in analysis/R/<r>.R. The app's links must land.

use network_success_sim::explain::{LANGS, texts};
use network_success_sim::spread;
use std::collections::BTreeSet;
use std::fs;

const REPORTS: [&str; 5] = ["ba_powerlaw", "network_metrics", "fitness", "robustness", "spread"];

fn read(path: &str) -> String {
    fs::read_to_string(format!("{}/{path}", env!("CARGO_MANIFEST_DIR")))
        .unwrap_or_else(|e| panic!("{path}: {e}"))
}

/// The qmd source for a report in one language.
fn qmd(lang: &str, report: &str) -> String {
    match lang {
        "de" => read(&format!("analysis/{report}.qmd")),
        _ => read(&format!("analysis/{lang}/{report}.qmd")),
    }
}

fn anchors(src: &str) -> BTreeSet<String> {
    src.split("{#")
        .skip(1)
        .filter_map(|s| s.split_once('}').map(|(id, _)| id.to_string()))
        .collect()
}

fn chunk_labels(src: &str) -> Vec<String> {
    src.lines()
        .filter_map(|l| l.strip_prefix("#| label: "))
        .map(str::to_string)
        .collect()
}

#[test]
fn languages_share_anchors_and_chunks() {
    for r in REPORTS {
        let (de, en) = (qmd("de", r), qmd("en", r));
        assert_eq!(anchors(&de), anchors(&en), "{r}: anchors");
        assert_eq!(chunk_labels(&de), chunk_labels(&en), "{r}: chunks");
        assert!(!chunk_labels(&de).is_empty(), "{r}: no chunks");
    }
}

/// Code lives once: every chunk label has a section in analysis/R/<r>.R, and the prose files
/// carry no code of their own.
#[test]
fn code_lives_in_one_r_file() {
    for r in REPORTS {
        let code = read(&format!("analysis/R/{r}.R"));
        for lang in LANGS {
            let src = qmd(lang, r);
            for label in chunk_labels(&src) {
                assert!(
                    code.contains(&format!("## ---- {label}\n")),
                    "{r}: no code for {label}"
                );
            }
            for chunk in src.split("```{r}").skip(1) {
                let body = chunk.split("```").next().unwrap();
                let code_lines = body
                    .lines()
                    .filter(|l| !l.trim().is_empty() && !l.starts_with("#|"));
                let loader = body.contains("read_chunk");
                assert!(
                    loader || code_lines.count() == 0,
                    "{lang} {r}: code in prose:\n{body}"
                );
            }
        }
    }
}

/// German texts link to reports/<r>.html#id, English ones to reports/en/<r>.html#id.
#[test]
fn app_links_land_on_an_anchor_in_their_language() {
    for lang in LANGS {
        let prefix = if lang == "de" {
            "reports/".to_string()
        } else {
            format!("reports/{lang}/")
        };
        for (id, t) in texts(lang) {
            for link in std::iter::once(&t.maths.link).chain(t.maths.fitness_link.as_ref()) {
                let rest = link
                    .strip_prefix(&prefix)
                    .unwrap_or_else(|| panic!("{lang} [{id}] {link}: not under {prefix}"));
                let (file, anchor) = rest.split_once('#').unwrap_or((rest, ""));
                let report = file.strip_suffix(".html").expect("html link");
                assert!(!report.contains('/'), "{lang} [{id}] {link}");
                if !anchor.is_empty() {
                    assert!(
                        anchors(&qmd(lang, report)).contains(anchor),
                        "{lang} [{id}] {link}: no anchor"
                    );
                }
            }
        }
    }
}

/// The spreading page links its own report, in its language.
#[test]
fn spread_page_links_its_report() {
    for lang in LANGS {
        let want = if lang == "de" { "reports/spread.html" } else { "reports/en/spread.html" };
        assert_eq!(spread::texts(lang).report_link, want, "{lang}");
    }
}

/// The film's scenes rest on three sections of the spreading report, in both languages (both
/// languages share the German anchor ids, like every report).
#[test]
fn spread_report_has_film_sections() {
    for lang in LANGS {
        let src = qmd(lang, "spread");
        for a in ["kipppunkt", "glueck", "sender-oder-kette"] {
            assert!(anchors(&src).contains(a), "{lang}: no anchor {a}");
        }
        for label in ["film-setup", "fig-tipping", "fig-luck", "tbl-film", "fig-virality"] {
            assert!(chunk_labels(&src).iter().any(|l| l == label), "{lang}: no chunk {label}");
        }
    }
}
