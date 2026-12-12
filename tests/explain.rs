use network_success_sim::explain::{LANGS, METRICS, facts, fill, laws, texts};
use network_success_sim::net::{NetParams, NetState, run};
use std::collections::BTreeSet;

fn fact(f: &[(&str, String)], name: &str) -> String {
    f.iter()
        .find(|(k, _)| *k == name)
        .unwrap_or_else(|| panic!("no fact {name}"))
        .1
        .clone()
}

#[test]
fn texts_cover_every_metric() {
    for lang in LANGS {
        let t = texts(lang);
        for id in METRICS {
            assert!(
                t.contains_key(id),
                "missing [{id}] in content/explain.{lang}.toml"
            );
        }
        assert_eq!(t.len(), METRICS.len(), "{lang}");
    }
}

/// Every template of one language, in a fixed order, so languages can be compared.
fn all_templates(lang: &str) -> Vec<(String, String)> {
    let t = texts(lang);
    let mut out = Vec::new();
    for id in METRICS {
        for (i, s) in t[id].templates().into_iter().enumerate() {
            out.push((format!("{id}#{i}"), s.to_string()));
        }
    }
    for (n, law) in laws(lang).iter().enumerate() {
        for (i, s) in law.templates().into_iter().enumerate() {
            out.push((format!("law{}#{i}", n + 1), s.to_string()));
        }
    }
    out
}

/// `{name}` outside TeX.
fn placeholders(s: &str) -> BTreeSet<&str> {
    s.split('$')
        .step_by(2)
        .flat_map(|part| part.split('{').skip(1))
        .filter_map(|p| p.split_once('}').map(|(name, _)| name))
        .filter(|name| name.chars().all(|c| c.is_ascii_alphanumeric() || c == '_'))
        .filter(|name| !name.is_empty())
        .collect()
}

/// A translation must use the same live numbers, else one language shows less.
#[test]
fn languages_use_the_same_placeholders() {
    let (de, en) = (all_templates("de"), all_templates("en"));
    assert_eq!(de.len(), en.len());
    for ((at, d), (_, e)) in de.iter().zip(&en) {
        assert_eq!(placeholders(d), placeholders(e), "{at}");
    }
}

/// TeX sits between single dollars; an odd count leaves raw TeX on the page.
#[test]
fn tex_delimiters_are_balanced() {
    for lang in LANGS {
        for (at, s) in all_templates(lang) {
            for line in s.lines() {
                assert!(line.matches('$').count() % 2 == 0, "{lang} {at}: {line}");
            }
        }
    }
}

/// Barabási's five laws of success (The Formula, 2018), in order.
#[test]
fn five_laws_in_every_language() {
    for lang in LANGS {
        let l = laws(lang);
        assert_eq!(l.len(), 5, "{lang}");
        // laws 1-3 show in the network models; teams and the Q-factor are not simulated yet
        let simulated: Vec<bool> = l.iter().map(|law| law.here.is_some()).collect();
        assert_eq!(simulated, [true, true, true, false, false], "{lang}");
    }
}

#[test]
fn degree_facts_fill_the_laws() {
    for params in [
        NetParams::ba(300, 2, 1),
        NetParams::er(300, 2, 1),
        NetParams::fitness(300, 2, 1),
    ] {
        let f = facts("degree", &run(&params));
        for lang in LANGS {
            for law in laws(lang) {
                for template in law.templates() {
                    let out = fill(template, &f);
                    assert!(placeholders(&out).is_empty(), "{lang} unfilled: {out}");
                }
            }
        }
    }
}

/// Law 2: the largest hub has `ratio` times the mean degree.
#[test]
fn ratio_is_largest_over_mean_degree() {
    let mut s = NetState::new(NetParams::er(10, 2, 1));
    for v in 1..10 {
        s.graph.add_edge(0, v); // star: k_max = 9, mean 1.8
    }
    assert_eq!(fact(&facts("degree", &s), "ratio"), "5");
}

#[test]
fn fill_replaces_named_placeholders() {
    let v = vec![("a", "1".to_string()), ("bc", "2,5".to_string())];
    assert_eq!(fill("x {a} y {bc}", &v), "x 1 y 2,5");
}

#[test]
fn fill_leaves_tex_alone() {
    let v = vec![("m", "2".to_string())];
    assert_eq!(
        fill("m = {m}, $\\frac{m}{t}$ {m}", &v),
        "m = 2, $\\frac{m}{t}$ 2"
    );
}

/// Every {name} in a metric's texts must be computed by `facts`, else the reader sees braces.
#[test]
fn facts_supply_every_placeholder() {
    for params in [
        NetParams::ba(300, 2, 1),
        NetParams::er(300, 2, 1),
        NetParams::fitness(300, 2, 1),
    ] {
        let s = run(&params);
        for lang in LANGS {
            let t = texts(lang);
            for id in METRICS {
                let f = facts(id, &s);
                for template in t[id].templates() {
                    let out = fill(template, &f);
                    assert!(
                        placeholders(&out).is_empty(),
                        "{lang} [{id}] unfilled: {out}"
                    );
                }
            }
        }
    }
}

#[test]
fn facts_use_decimal_comma() {
    let s = run(&NetParams::ba(300, 2, 1));
    assert_eq!(fact(&facts("degree", &s), "mean"), "4,0");
}

/// The fitness texts name the largest hub's fitness and arrival rank.
#[test]
fn degree_facts_describe_the_largest_hub() {
    let s = run(&NetParams::fitness(300, 2, 1));
    let deg = s.graph.degrees();
    let hub = (0..deg.len())
        .max_by_key(|&i| (deg[i], std::cmp::Reverse(i)))
        .unwrap();
    let f = facts("degree", &s);
    assert_eq!(
        fact(&f, "hub_eta"),
        format!("{:.2}", s.fitness[hub]).replace('.', ",")
    );
    assert_eq!(fact(&f, "hub_rank"), (hub + 1).to_string());
}

/// Hand-built: node 15 is the hub, node 0 second, then ties by arrival among degree-1 nodes.
#[test]
fn degree_facts_rank_a_known_network() {
    let mut s = NetState::new(NetParams::er(20, 2, 1)); // 20 nodes, no edges
    for v in 0..6 {
        s.graph.add_edge(15, v);
    }
    for v in 6..10 {
        s.graph.add_edge(0, v);
    }
    s.fitness[15] = 0.5;
    let f = facts("degree", &s);
    // top ten: 15, 0, 1..=8; the first tenth is nodes 0 and 1
    assert_eq!(fact(&f, "hub_rank"), "16");
    assert_eq!(fact(&f, "hub_eta"), "0,50");
    assert_eq!(fact(&f, "late"), "8");
    assert_eq!(fact(&f, "fit_top"), "0,95");
}

/// Report links open in a new tab; they must stay relative paths into our own reports.
#[test]
fn maths_links_point_into_reports() {
    for (id, t) in LANGS.iter().flat_map(|&l| texts(l)) {
        for link in std::iter::once(&t.maths.link).chain(t.maths.fitness_link.as_ref()) {
            assert!(
                link.starts_with("reports/") && !link.contains(':') && !link.contains(".."),
                "[{id}] link {link}"
            );
        }
    }
}

#[test]
fn facts_survive_an_empty_network() {
    // the random network starts without edges
    let s = NetState::new(NetParams::er(10, 2, 1));
    for id in METRICS {
        facts(id, &s);
    }
}
