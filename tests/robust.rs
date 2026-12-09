use network_success_sim::graph::Graph;
use network_success_sim::net::{NetParams, run};
use network_success_sim::robust::{Strategy, giant_after_removal, removal_order};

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

#[test]
fn giant_component_shrinks_as_nodes_go() {
    // path 0-1-2-3; out[i] = largest component after removing the first i nodes
    let path = graph(4, &[(0, 1), (1, 2), (2, 3)]);
    assert_eq!(
        giant_after_removal(&path, &[1, 0, 2, 3]),
        vec![4, 2, 2, 1, 0]
    );
}

#[test]
fn removing_the_hub_shatters_a_star() {
    let star = graph(4, &[(0, 1), (0, 2), (0, 3)]);
    let order = removal_order(&star, Strategy::Degree, 1);
    assert_eq!(order[0], 0);
    assert_eq!(giant_after_removal(&star, &order), vec![4, 1, 1, 1, 0]);
}

#[test]
fn random_order_is_a_seeded_permutation() {
    let g = run(&NetParams::ba(500, 2, 1)).graph;
    let mut a = removal_order(&g, Strategy::Random, 7);
    assert_eq!(a, removal_order(&g, Strategy::Random, 7));
    assert_ne!(a, removal_order(&g, Strategy::Random, 8));
    a.sort();
    assert_eq!(a, (0..500).collect::<Vec<u32>>());
}

/// Share of nodes in the giant component after removing a fraction f.
fn giant_share(g: &Graph, s: Strategy, f: f64) -> f64 {
    let n = g.n_nodes();
    giant_after_removal(g, &removal_order(g, s, 3))[(f * n as f64) as usize] as f64 / n as f64
}

#[test]
fn scale_free_survives_failure_but_not_attack() {
    // Albert, Jeong & Barabási 2000: robust to random failure, fragile to hub attack
    let g = run(&NetParams::ba(10_000, 2, 1)).graph;
    assert!(giant_share(&g, Strategy::Random, 0.2) > 0.6);
    assert!(giant_share(&g, Strategy::Degree, 0.2) < 0.3);
}

#[test]
fn random_network_suffers_less_from_attack_than_scale_free() {
    let ba = run(&NetParams::ba(10_000, 2, 1)).graph;
    let er = run(&NetParams::er(10_000, 2, 1)).graph;
    assert!(giant_share(&er, Strategy::Degree, 0.2) > giant_share(&ba, Strategy::Degree, 0.2));
}
