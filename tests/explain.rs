use network_success_sim::explain::{METRICS, facts, fill, texts};
use network_success_sim::graph::Graph;
use network_success_sim::net::{NetParams, run};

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
    for params in [NetParams::ba(300, 2, 1), NetParams::er(300, 2, 1)] {
        let g = run(&params).graph;
        for id in METRICS {
            let f = facts(id, &g, params.m);
            for template in t[id].templates() {
                let out = fill(template, &f);
                assert!(!out.contains('{'), "[{id}] unfilled: {out}");
            }
        }
    }
}

#[test]
fn facts_use_decimal_comma() {
    let g = run(&NetParams::ba(300, 2, 1)).graph;
    let f = facts("degree", &g, 2);
    let mean = &f.iter().find(|(k, _)| *k == "mean").unwrap().1;
    assert_eq!(mean, "4,0");
}

#[test]
fn facts_survive_an_empty_network() {
    // the random network starts without edges
    let mut g = Graph::default();
    for _ in 0..10 {
        g.add_node();
    }
    for id in METRICS {
        facts(id, &g, 2);
    }
}
