use network_success_sim::explain::{METRICS, facts, fill, texts};
use network_success_sim::net::{NetParams, NetState, run};

fn fact(f: &[(&str, String)], name: &str) -> String {
    f.iter()
        .find(|(k, _)| *k == name)
        .unwrap_or_else(|| panic!("no fact {name}"))
        .1
        .clone()
}

#[test]
fn texts_cover_every_metric() {
    let t = texts();
    for id in METRICS {
        assert!(t.contains_key(id), "missing [{id}] in content/explain.toml");
    }
    assert_eq!(t.len(), METRICS.len());
}

#[test]
fn fill_replaces_named_placeholders() {
    let v = vec![("a", "1".to_string()), ("bc", "2,5".to_string())];
    assert_eq!(fill("x {a} y {bc}", &v), "x 1 y 2,5");
}

/// Every {name} in a metric's texts must be computed by `facts`, else the reader sees braces.
#[test]
fn facts_supply_every_placeholder() {
    let t = texts();
    for params in [
        NetParams::ba(300, 2, 1),
        NetParams::er(300, 2, 1),
        NetParams::fitness(300, 2, 1),
    ] {
        let s = run(&params);
        for id in METRICS {
            let f = facts(id, &s);
            for template in t[id].templates() {
                let out = fill(template, &f);
                assert!(!out.contains('{'), "[{id}] unfilled: {out}");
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
    for (id, t) in texts() {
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
