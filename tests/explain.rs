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

/// Of the ten largest hubs, how many arrived after the first tenth of the nodes.
#[test]
fn late_counts_latecomers_among_the_top_ten() {
    let s = run(&NetParams::fitness(300, 2, 1));
    let deg = s.graph.degrees();
    let mut ids: Vec<usize> = (0..deg.len()).collect();
    ids.sort_by_key(|&i| (std::cmp::Reverse(deg[i]), i));
    let late = ids[..10].iter().filter(|&&i| i >= 30).count();
    assert_eq!(fact(&facts("degree", &s), "late"), late.to_string());
}

#[test]
fn facts_survive_an_empty_network() {
    // the random network starts without edges
    let s = NetState::new(NetParams::er(10, 2, 1));
    for id in METRICS {
        facts(id, &s);
    }
}
