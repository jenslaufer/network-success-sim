use network_success_sim::graph::Graph;
use network_success_sim::metrics::*;
use network_success_sim::net::{NetParams, run};

fn graph(n: usize, edges: &[(u32, u32)]) -> Graph {
    let mut g = Graph::default();
    for _ in 0..n {
        g.add_node();
    }
    for &(u, v) in edges {
        g.add_edge(u, v);
    }
    g
}

fn path4() -> Graph {
    graph(4, &[(0, 1), (1, 2), (2, 3)])
}

/// Triangle 0-1-2 plus pendant 3 hanging on 2.
fn kite() -> Graph {
    graph(4, &[(0, 1), (1, 2), (0, 2), (2, 3)])
}

fn close(a: f64, b: f64) -> bool {
    (a - b).abs() < 1e-9
}

#[test]
fn ccdf_gives_share_with_at_least_k() {
    assert_eq!(ccdf(&[1.0, 1.0, 2.0]), vec![(1.0, 1.0), (2.0, 1.0 / 3.0)]);
}

#[test]
fn distances_count_each_pair_once() {
    // index = distance; path 0-1-2-3: three pairs at 1, two at 2, one at 3
    assert_eq!(distance_counts(&path4()), vec![0, 3, 2, 1]);
}

#[test]
fn distances_cover_all_pairs_of_connected_graph() {
    let g = run(&NetParams::ba(300, 2, 1)).graph;
    let total: usize = distance_counts(&g).iter().sum();
    assert_eq!(total, 300 * 299 / 2);
}

#[test]
fn clustering_counts_linked_neighbour_pairs() {
    let c = local_clustering(&kite());
    assert!(close(c[0], 1.0) && close(c[1], 1.0));
    assert!(close(c[2], 1.0 / 3.0));
    assert!(close(c[3], 0.0)); // degree 1: no pairs
}

#[test]
fn betweenness_is_share_of_shortest_paths_through_node() {
    // path: node 1 lies on (0,2) and (0,3); of 3 pairs not involving it -> 2/3
    let b = betweenness(&path4());
    assert!(close(b[0], 0.0) && close(b[3], 0.0));
    assert!(close(b[1], 2.0 / 3.0) && close(b[2], 2.0 / 3.0));
}

#[test]
fn betweenness_splits_between_equal_paths() {
    // square 0-1-2-3-0: pair (0,2) has two shortest paths, via 1 and via 3
    let b = betweenness(&graph(4, &[(0, 1), (1, 2), (2, 3), (3, 0)]));
    for x in b {
        assert!(close(x, 0.5 / 3.0));
    }
}

#[test]
fn coreness_peels_low_degree_shells() {
    assert_eq!(coreness(&kite()), vec![2, 2, 2, 1]);
}

#[test]
fn coreness_of_ba_is_m_everywhere() {
    let g = run(&NetParams::ba(500, 3, 4)).graph;
    assert!(coreness(&g).iter().all(|&c| c == 3));
}

#[test]
fn neighbour_degree_is_mean_degree_of_neighbours() {
    let star = graph(4, &[(0, 1), (0, 2), (0, 3)]);
    assert_eq!(neighbour_degree(&star), vec![1.0, 3.0, 3.0, 3.0]);
}

#[test]
fn mean_by_degree_groups_values() {
    let g = kite(); // degrees 2, 2, 3, 1
    let m = mean_by_degree(&g, &[1.0, 3.0, 5.0, 7.0]);
    assert_eq!(m, vec![(1.0, 7.0), (2.0, 2.0), (3.0, 5.0)]);
}

#[test]
fn top_share_is_share_of_degree_held_by_top_nodes() {
    let d = [10, 1, 1, 1, 1, 1, 1, 1, 1, 1];
    assert!(close(top_share(&d, 0.1), 10.0 / 19.0));
}

#[test]
fn assortativity_correlates_degrees_at_edge_ends() {
    let star = graph(4, &[(0, 1), (0, 2), (0, 3)]);
    assert!(close(assortativity(&star), -1.0));
    assert!(close(assortativity(&path4()), -0.5));
}
