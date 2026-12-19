use network_success_sim::graph::Graph;
use network_success_sim::metrics::coreness;
use network_success_sim::spread::{ROLES, Role, cascade, reach, role_dot, seed_set};
use network_success_sim::structures::{build, watts_strogatz};

/// Centre 0 with leaves 1..=10.
fn star() -> Graph {
    let mut g = Graph::default();
    for _ in 0..11 {
        g.add_node();
    }
    for l in 1..=10 {
        g.add_edge(0, l);
    }
    g
}

#[test]
fn full_strength_reaches_everyone() {
    let g = watts_strogatz(625, 6, 0.05, 1);
    let seeds = seed_set(&g, 0);
    let s = cascade(&g, &seeds, 1.0, 1, 1);
    assert_eq!(reach(&s, seeds.len()), 1.0);
}

#[test]
fn zero_strength_stays_with_seeds() {
    let g = watts_strogatz(625, 6, 0.05, 1);
    let seeds = seed_set(&g, 0);
    let s = cascade(&g, &seeds, 0.0, 1, 1);
    assert_eq!(s.per_round, vec![seeds.len() as u32]);
    assert_eq!(reach(&s, seeds.len()), 0.0);
}

#[test]
fn ring_lattice_passes_threshold_two() {
    let g = watts_strogatz(100, 6, 0.0, 1);
    let seeds = seed_set(&g, 0);
    let s = cascade(&g, &seeds, 1.0, 2, 1);
    assert_eq!(reach(&s, seeds.len()), 1.0);
}

#[test]
fn threshold_above_reach_dies() {
    let mut g = star();
    let mut prev = 1;
    for _ in 0..5 {
        let d = g.add_node();
        g.add_edge(prev, d);
        prev = d;
    }
    let seeds = vec![prev];
    let s = cascade(&g, &seeds, 1.0, 2, 1);
    assert_eq!(s.per_round.len(), 1);
    assert_eq!(s.adopted_at.iter().flatten().count(), 1);
}

#[test]
fn each_adopter_tells_once() {
    let g = star();
    let s = cascade(&g, &[0], 0.5, 1, 7);
    for l in 1..=10 {
        assert!(matches!(s.adopted_at[l], Some(1) | None), "leaf {l}");
    }
}

#[test]
fn same_seed_same_run() {
    let g = build("scale-free", 1).graph;
    let seeds = seed_set(&g, 3);
    let a = cascade(&g, &seeds, 0.3, 1, 5);
    let b = cascade(&g, &seeds, 0.3, 1, 5);
    assert_eq!(a.adopted_at, b.adopted_at);
    assert_eq!(a.per_round, b.per_round);
}

#[test]
fn other_seed_other_run() {
    let g = build("scale-free", 1).graph;
    let seeds = seed_set(&g, 3);
    let a = cascade(&g, &seeds, 0.3, 1, 5);
    let b = cascade(&g, &seeds, 0.3, 1, 6);
    assert_ne!(a.adopted_at, b.adopted_at);
}

#[test]
fn roles_pick_their_dot() {
    let g = build("scale-free", 1).graph;
    let deg = g.degrees();
    let core = coreness(&g);
    let hub = role_dot(&g, Role::Hub, 1) as usize;
    assert_eq!(deg[hub], *deg.iter().max().unwrap());
    let c = role_dot(&g, Role::Core, 1) as usize;
    assert_eq!(core[c], *core.iter().max().unwrap());
    let e = role_dot(&g, Role::Edge, 1) as usize;
    let min_core = *core.iter().min().unwrap();
    assert_eq!(core[e], min_core);
    let min_deg = (0..g.n_nodes())
        .filter(|&u| core[u] == min_core)
        .map(|u| deg[u])
        .min()
        .unwrap();
    assert_eq!(deg[e], min_deg);
    assert_eq!(role_dot(&g, Role::Random, 9), role_dot(&g, Role::Random, 9));
    assert!(ROLES.iter().all(|r| Role::parse(r).is_some()));
    assert!(Role::parse("nope").is_none());
}

#[test]
fn seed_set_is_dot_and_neighbours() {
    let g = build("scale-free", 1).graph;
    for d in [0u32, 7, 100] {
        let s = seed_set(&g, d);
        assert_eq!(s[0], d);
        assert_eq!(s.len(), 1 + g.degree(d));
    }
}
