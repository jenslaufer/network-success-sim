use network_success_sim::export::write_nodes_csv;
use network_success_sim::graph::Graph;
use network_success_sim::net::{NetParams, run};
use network_success_sim::stats::{degree_counts, powerlaw_alpha_mle};
use std::collections::HashSet;

fn params(n: usize, m: usize, seed: u64) -> NetParams {
    NetParams::ba(n, m, seed)
}

#[test]
fn graph_counts_nodes_edges_and_degrees() {
    let mut g = Graph::default();
    let (a, b, c) = (g.add_node(), g.add_node(), g.add_node());
    g.add_edge(a, b);
    g.add_edge(a, c);
    assert_eq!(g.n_nodes(), 3);
    assert_eq!(g.n_edges(), 2);
    assert_eq!(g.degrees(), vec![2, 1, 1]);
    assert!(g.has_edge(b, a));
    assert!(!g.has_edge(b, c));
}

#[test]
fn ba_grows_to_n_nodes_with_m_edges_per_newcomer() {
    let (n, m) = (2_000, 3);
    let s = run(&params(n, m, 1));
    assert_eq!(s.graph.n_nodes(), n);
    // seed clique of m+1 nodes, then m edges per newcomer
    assert_eq!(s.graph.n_edges(), m * (m + 1) / 2 + (n - m - 1) * m);
    assert_eq!(*s.graph.degrees().iter().min().unwrap(), m);
}

#[test]
fn ba_has_no_self_loops_or_multi_edges() {
    let s = run(&params(2_000, 4, 2));
    for u in 0..s.graph.n_nodes() as u32 {
        let nb = s.graph.neighbors(u);
        assert!(!nb.contains(&u), "self loop at {u}");
        assert_eq!(
            nb.iter().collect::<HashSet<_>>().len(),
            nb.len(),
            "multi edge at {u}"
        );
    }
}

#[test]
fn ba_records_birth_step_per_node() {
    let s = run(&params(500, 2, 3));
    assert_eq!(s.birth.len(), 500);
    assert!(s.birth.windows(2).all(|w| w[0] <= w[1]));
}

#[test]
fn ba_is_reproducible_by_seed() {
    let a = run(&params(3_000, 3, 42)).graph.degrees();
    let b = run(&params(3_000, 3, 42)).graph.degrees();
    let c = run(&params(3_000, 3, 43)).graph.degrees();
    assert_eq!(a, b);
    assert_ne!(a, c);
}

#[test]
fn ba_rewards_early_arrivals() {
    // first-mover advantage: k_i(t) ~ (t / t_i)^(1/2)
    let d = run(&params(20_000, 3, 7)).graph.degrees();
    let mean = |s: &[usize]| s.iter().sum::<usize>() as f64 / s.len() as f64;
    assert!(mean(&d[..100]) > 5.0 * mean(&d[d.len() - 100..]));
}

#[test]
fn ba_degree_distribution_matches_theory() {
    // p(k) = 2m(m+1) / (k(k+1)(k+2)) ~ k^-3; p(m) = 2/(m+2)
    let m = 3;
    let s = run(&params(100_000, m, 11));
    let d = s.graph.degrees();
    let share_m = degree_counts(&d)[&m] as f64 / d.len() as f64;
    assert!((share_m - 0.4).abs() < 0.02, "p(m) = {share_m}");
    let alpha = powerlaw_alpha_mle(&d, 10);
    assert!((2.7..3.3).contains(&alpha), "alpha = {alpha}");
}

#[test]
fn degree_counts_tallies_each_degree() {
    let c = degree_counts(&[1, 1, 2, 5]);
    assert_eq!(
        c.into_iter().collect::<Vec<_>>(),
        vec![(1, 2), (2, 1), (5, 1)]
    );
}

#[test]
fn powerlaw_mle_recovers_known_exponent() {
    // deterministic sample from a continuous power law with alpha = 2.5, kmin = 10
    let n = 50_000;
    let d: Vec<usize> = (0..n)
        .map(|i| {
            let u = (i as f64 + 0.5) / n as f64;
            (9.5 * (1.0 - u).powf(-1.0 / 1.5) + 0.5).floor() as usize
        })
        .collect();
    let alpha = powerlaw_alpha_mle(&d, 10);
    assert!((alpha - 2.5).abs() < 0.05, "alpha = {alpha}");
}

#[test]
fn nodes_csv_has_header_and_one_row_per_node() {
    let s = run(&params(50, 2, 5));
    let mut buf = Vec::new();
    write_nodes_csv(&s, &mut buf).unwrap();
    let text = String::from_utf8(buf).unwrap();
    let lines: Vec<&str> = text.lines().collect();
    assert_eq!(lines[0], "id,birth,degree,fitness");
    assert_eq!(lines.len(), 51);
    assert_eq!(lines[1], format!("0,0,{},1", s.graph.degree(0)));
}

#[test]
fn poisson_ccdf_gives_share_with_at_least_k() {
    use network_success_sim::stats::poisson_ccdf;
    assert!((poisson_ccdf(4.0, 0) - 1.0).abs() < 1e-12);
    // P(K >= 1) = 1 - e^-4
    assert!((poisson_ccdf(4.0, 1) - (1.0 - (-4.0f64).exp())).abs() < 1e-12);
    // P(K >= 3) = 1 - e^-4 (1 + 4 + 8)
    assert!((poisson_ccdf(4.0, 3) - (1.0 - 13.0 * (-4.0f64).exp())).abs() < 1e-12);
}
