use network_success_sim::er::random_graph;
use network_success_sim::export::write_edges_csv;
use std::collections::HashSet;

#[test]
fn er_has_exact_node_and_edge_count() {
    let g = random_graph(1_000, 3_000, 1);
    assert_eq!(g.n_nodes(), 1_000);
    assert_eq!(g.n_edges(), 3_000);
}

#[test]
fn er_has_no_self_loops_or_multi_edges() {
    let g = random_graph(500, 2_000, 2);
    for u in 0..g.n_nodes() as u32 {
        let nb = g.neighbors(u);
        assert!(!nb.contains(&u));
        assert_eq!(nb.iter().collect::<HashSet<_>>().len(), nb.len());
    }
}

#[test]
fn er_is_reproducible_by_seed() {
    assert_eq!(
        random_graph(800, 2_400, 5).degrees(),
        random_graph(800, 2_400, 5).degrees()
    );
    assert_ne!(
        random_graph(800, 2_400, 5).degrees(),
        random_graph(800, 2_400, 6).degrees()
    );
}

#[test]
fn er_degrees_are_poisson_without_hubs() {
    // mean degree 6: Poisson has variance = mean and practically no node above 25
    let d = random_graph(100_000, 300_000, 3).degrees();
    let n = d.len() as f64;
    let mean = d.iter().sum::<usize>() as f64 / n;
    let var = d.iter().map(|&k| (k as f64 - mean).powi(2)).sum::<f64>() / n;
    assert!((mean - 6.0).abs() < 1e-9);
    assert!((var - 6.0).abs() < 0.2, "variance = {var}");
    assert!(*d.iter().max().unwrap() < 25);
}

#[test]
fn edges_csv_lists_each_edge_once() {
    let g = random_graph(20, 30, 4);
    let mut buf = Vec::new();
    write_edges_csv(&g, &mut buf).unwrap();
    let text = String::from_utf8(buf).unwrap();
    let rows: Vec<&str> = text.lines().collect();
    assert_eq!(rows[0], "from,to");
    assert_eq!(rows.len(), 31);
    let pairs: HashSet<(u32, u32)> = rows[1..]
        .iter()
        .map(|r| {
            let (a, b) = r.split_once(',').unwrap();
            (a.parse().unwrap(), b.parse().unwrap())
        })
        .collect();
    assert_eq!(pairs.len(), 30);
    assert!(pairs.iter().all(|(a, b)| a < b && g.has_edge(*a, *b)));
}

fn grown(n: usize, m: usize, seed: u64) -> network_success_sim::net::NetState {
    network_success_sim::net::run(&network_success_sim::net::NetParams::er(n, m, seed))
}

#[test]
fn er_growth_has_all_nodes_and_ba_edge_count() {
    // same size as BA(n, m), so the two can be compared side by side
    let (n, m) = (2_000, 3);
    let s = grown(n, m, 1);
    assert_eq!(s.graph.n_nodes(), n);
    assert_eq!(s.graph.n_edges(), m * (m + 1) / 2 + (n - m - 1) * m);
}

#[test]
fn er_growth_starts_empty_and_adds_m_edges_per_step() {
    use network_success_sim::net::{NetParams, NetState};
    let mut s = NetState::new(NetParams::er(100, 2, 1));
    assert_eq!((s.graph.n_nodes(), s.graph.n_edges()), (100, 0));
    s.grow();
    assert_eq!(s.graph.n_edges(), 2);
}

#[test]
fn er_growth_equals_static_random_graph() {
    let s = grown(500, 2, 7);
    let g = random_graph(500, s.graph.n_edges(), 7);
    assert_eq!(s.graph.degrees(), g.degrees());
}
