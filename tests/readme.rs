//! The README is the project's front page on GitHub: every local image and link in it must exist,
//! and it must name both licences.

use std::path::Path;

fn local_targets(md: &str) -> Vec<String> {
    md.split("](")
        .skip(1)
        .filter_map(|rest| rest.split(')').next())
        .map(|t| t.split('#').next().unwrap_or("").to_string())
        .filter(|t| !t.is_empty() && !t.contains("://") && !t.starts_with("mailto:"))
        .collect()
}

#[test]
fn every_local_link_and_image_in_the_readme_exists() {
    let md = std::fs::read_to_string("README.md").unwrap();
    let missing: Vec<_> = local_targets(&md).into_iter().filter(|t| !Path::new(t).exists()).collect();
    assert!(missing.is_empty(), "README links missing files: {missing:?}");
}

#[test]
fn the_readme_shows_screenshots_and_names_both_licences() {
    let md = std::fs::read_to_string("README.md").unwrap();
    assert!(md.matches("](docs/screens/").count() >= 4, "fewer than four screenshots");
    for f in ["LICENSE", "LICENSE-CONTENT.md", "THIRD_PARTY.md"] {
        assert!(md.contains(&format!("]({f})")), "README does not link {f}");
        assert!(Path::new(f).exists(), "{f} missing");
    }
}

#[test]
fn report_footers_link_the_source_and_licences_and_say_the_project_is_independent() {
    for (lang, independent) in [("de", "Unabhängiges Projekt"), ("en", "Independent project")] {
        let html = std::fs::read_to_string(format!("analysis/partials/legal.{lang}.html")).unwrap();
        for needle in ["https://github.com/jenslaufer/network-success-sim", "/third-party-licenses.txt", independent] {
            assert!(html.contains(needle), "legal.{lang}.html lacks {needle}");
        }
    }
}
