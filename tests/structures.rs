use network_success_sim::explain::LANGS;
use network_success_sim::metrics;
use network_success_sim::structures::{
    KINDS, N, build, facts, hierarchical, series, texts, watts_strogatz,
};
use std::collections::BTreeSet;

fn mean(v: &[f64]) -> f64 {
    v.iter().sum::<f64>() / v.len() as f64
}

/// Least-squares slope of ln y over ln x.
fn log_slope(points: &[[f64; 2]]) -> f64 {
    let p: Vec<(f64, f64)> = points.iter().map(|[x, y]| (x.ln(), y.ln())).collect();
    let (mx, my) = (
        p.iter().map(|q| q.0).sum::<f64>() / p.len() as f64,
        p.iter().map(|q| q.1).sum::<f64>() / p.len() as f64,
    );
    let cov: f64 = p.iter().map(|(x, y)| (x - mx) * (y - my)).sum();
    let var: f64 = p.iter().map(|(x, _)| (x - mx).powi(2)).sum();
    cov / var
}

#[test]
fn every_kind_builds_a_simple_graph_whose_order_lists_each_edge_once() {
    for kind in KINDS {
        let b = build(kind, 1);
        assert_eq!(b.graph.n_nodes(), N, "{kind}");
        assert_eq!(b.order.len(), b.graph.n_edges(), "{kind}");
        let set: BTreeSet<_> = b.order.iter().map(|&(u, v)| (u.min(v), u.max(v))).collect();
        assert_eq!(set.len(), b.order.len(), "{kind}: duplicate edge");
        assert!(
            b.order
                .iter()
                .all(|&(u, v)| u != v && b.graph.has_edge(u, v)),
            "{kind}"
        );
    }
}

/// Rewiring can hit a pair whose ring link moved away earlier; it must still be listed once.
#[test]
fn small_world_order_lists_each_edge_once_for_any_seed() {
    for seed in 1..400 {
        let b = build("small-world", seed);
        let set: BTreeSet<_> = b.order.iter().map(|&(u, v)| (u.min(v), u.max(v))).collect();
        assert_eq!(set.len(), b.order.len(), "seed {seed}: duplicate edge");
        assert_eq!(b.order.len(), b.graph.n_edges(), "seed {seed}");
    }
}

#[test]
fn same_seed_same_network() {
    for kind in KINDS {
        assert_eq!(build(kind, 7).order, build(kind, 7).order, "{kind}");
    }
}

/// Ravasz & Barabási (2003): a 5-dot module, four copies wired to the centre, three times over.
#[test]
fn hierarchical_model_has_the_published_sizes() {
    let g = hierarchical(0);
    assert_eq!((g.n_nodes(), g.n_edges()), (5, 10));
    let sizes: Vec<_> = (1..=3)
        .map(|l| {
            let g = hierarchical(l);
            (g.n_nodes(), g.n_edges())
        })
        .collect();
    assert_eq!(sizes, [(25, 66), (125, 394), (625, 2226)]);
    // the centre collects the 4 + 16 + 64 + 256 bottom dots
    assert_eq!(hierarchical(3).degree(0), 340);
}

/// Its signature: clustering falls as 1/k (slope -1 on log-log axes).
#[test]
fn hierarchical_clustering_falls_as_one_over_k() {
    let b = build("hierarchical", 1);
    let slope = log_slope(&series(&b.graph).clustering.points);
    assert!((-1.2..=-0.8).contains(&slope), "slope {slope}");
}

/// Watts & Strogatz (1998): a little rewiring keeps the clustering of the ring but collapses
/// the distances to those of a random network.
#[test]
fn small_world_is_clustered_like_a_ring_and_close_like_chance() {
    let ring = facts(&watts_strogatz(N, 6, 0.0, 1));
    let sw = facts(&build("small-world", 1).graph);
    let random = facts(&build("random", 1).graph);
    assert!(
        (ring.clustering - 0.6).abs() < 1e-9,
        "ring C {}",
        ring.clustering
    );
    assert!(sw.clustering > 0.4, "C {}", sw.clustering);
    assert!(sw.clustering > 10.0 * random.clustering);
    assert!(
        sw.distance < ring.distance / 4.0,
        "{} vs {}",
        sw.distance,
        ring.distance
    );
    assert!(sw.distance < 2.5 * random.distance);
    // the texts quote the bare ring's 52 steps
    assert!((ring.distance - 52.5).abs() < 1e-9);
}

/// Drawn in order, the ring and the hierarchy grow dot by dot: the highest dot drawn so far
/// rises steadily instead of jumping to the end at once.
#[test]
fn drawing_order_grows_dot_by_dot() {
    for kind in ["small-world", "scale-free", "hierarchical"] {
        let b = build(kind, 1);
        let early = b.order[..b.order.len() / 10]
            .iter()
            .map(|&(u, v)| u.max(v))
            .max()
            .unwrap();
        assert!(
            (early as usize) < N / 4,
            "{kind}: dot {early} in the first tenth"
        );
    }
}

#[test]
fn small_world_rewiring_keeps_the_edge_count() {
    for p in [0.0, 0.05, 1.0] {
        assert_eq!(watts_strogatz(N, 6, p, 3).n_edges(), N * 3, "p {p}");
    }
}

/// Only the scale-free and the hierarchical network have hubs; their degrees span a wide range.
#[test]
fn hubs_only_where_attachment_or_hierarchy_makes_them() {
    let max = |kind| facts(&build(kind, 1).graph).max_degree;
    assert!(max("random") < 20 && max("small-world") < 20);
    assert!(max("scale-free") > 40);
    assert!(max("hierarchical") == 340);
}

#[test]
fn random_network_has_the_mean_degree_of_the_others() {
    let f = facts(&build("random", 1).graph);
    assert!((f.mean_degree - 6.0).abs() < 1e-9);
    assert!(f.clustering < 0.03, "C {}", f.clustering);
}

#[test]
fn facts_match_the_metrics_module() {
    let g = build("scale-free", 1).graph;
    let f = facts(&g);
    assert_eq!(f.nodes, N);
    assert_eq!(f.links, g.n_edges());
    assert!((f.clustering - mean(&metrics::local_clustering(&g))).abs() < 1e-12);
    let d = metrics::distance_counts(&g);
    assert_eq!(f.diameter, d.len() - 1);
}

#[test]
fn series_are_log_log_and_positive() {
    for kind in KINDS {
        let s = series(&build(kind, 1).graph);
        for c in [&s.degree, &s.clustering] {
            assert!(c.log_x && c.log_y, "{kind}");
            assert!(!c.points.is_empty(), "{kind}");
            assert!(c.points.iter().all(|[x, y]| *x > 0.0 && *y > 0.0), "{kind}");
        }
    }
}

/// Every kind has its text in both languages, with the same fields filled and no placeholders.
#[test]
fn texts_cover_every_kind_in_both_languages() {
    for lang in LANGS {
        let t = texts(lang);
        let ids: Vec<_> = t.iter().map(|k| k.id.as_str()).collect();
        assert_eq!(ids, KINDS, "{lang}");
        for k in &t {
            for s in k.templates() {
                assert!(!s.trim().is_empty(), "{lang} {}: empty field", k.id);
                assert!(!s.contains('{') && !s.contains('$'), "{lang} {}: {s}", k.id);
            }
            assert!(
                ["none", "hub"].contains(&k.mark.as_str()),
                "{lang} {}",
                k.id
            );
        }
    }
    let marks = |l| texts(l).into_iter().map(|k| k.mark).collect::<Vec<_>>();
    assert_eq!(marks("de"), marks("en"));
}
