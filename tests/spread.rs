use network_success_sim::film::{FILM_NET_SEED, run_seed};
use network_success_sim::graph::Graph;
use network_success_sim::metrics::coreness;
use network_success_sim::spread::{
    MAX_SEED_NEIGHBOURS, ROLES, Role, SeedMode, cascade, reach, role_dot, seed_set, start_set,
    structural_virality, texts,
};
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
    let seeds = seed_set(&g, 0, 1);
    let s = cascade(&g, &seeds, 1.0, 1, 1, 1);
    assert_eq!(reach(&s, seeds.len()), 1.0);
}

#[test]
fn zero_strength_stays_with_seeds() {
    let g = watts_strogatz(625, 6, 0.05, 1);
    let seeds = seed_set(&g, 0, 1);
    let s = cascade(&g, &seeds, 0.0, 1, 1, 1);
    assert_eq!(s.per_round[0], seeds.len() as u32);
    assert!(s.per_round[1..].iter().all(|&n| n == 0));
    assert_eq!(reach(&s, seeds.len()), 0.0);
}

#[test]
fn ring_lattice_passes_threshold_two() {
    let g = watts_strogatz(100, 6, 0.0, 1);
    let seeds = seed_set(&g, 0, 1);
    let s = cascade(&g, &seeds, 1.0, 2, 1, 1);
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
    let s = cascade(&g, &seeds, 1.0, 2, 1, 1);
    assert!(s.per_round[1..].iter().all(|&n| n == 0));
    assert_eq!(s.adopted_at.iter().flatten().count(), 1);
}

#[test]
fn same_seed_same_run() {
    let g = build("scale-free", 1).graph;
    let seeds = seed_set(&g, 3, 1);
    let a = cascade(&g, &seeds, 0.3, 1, 1, 5);
    let b = cascade(&g, &seeds, 0.3, 1, 1, 5);
    assert_eq!(a.adopted_at, b.adopted_at);
    assert_eq!(a.per_round, b.per_round);
}

#[test]
fn other_seed_other_run() {
    let g = build("scale-free", 1).graph;
    let seeds = seed_set(&g, 3, 1);
    let a = cascade(&g, &seeds, 0.3, 1, 1, 5);
    let b = cascade(&g, &seeds, 0.3, 1, 1, 6);
    assert_ne!(a.adopted_at, b.adopted_at);
}

#[test]
fn roles_pick_their_dot() {
    let g = build("scale-free", 1).graph;
    let deg = g.degrees();
    let core = coreness(&g);
    let hub = role_dot(&g, Role::Hub, 1) as usize;
    assert_eq!(deg[hub], *deg.iter().max().unwrap());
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
fn core_role_is_gone() {
    assert_eq!(ROLES, ["hub", "edge", "random"]);
    assert!(Role::parse("core").is_none());
}

fn path(n: u32) -> Graph {
    let mut g = Graph::default();
    for _ in 0..n {
        g.add_node();
    }
    for k in 1..n {
        g.add_edge(k - 1, k);
    }
    g
}

#[test]
fn d_one_is_tell_once() {
    let g = star();
    let s = cascade(&g, &[0], 0.5, 1, 1, 7);
    for l in 1..=10 {
        assert!(matches!(s.adopted_at[l], Some(1) | None), "leaf {l}");
    }
}

#[test]
fn longer_talk_reaches_more() {
    let g = build("small-world", 1).graph;
    let mean = |d: u32| -> f64 {
        (0..50u64)
            .map(|seed| {
                let dot = role_dot(&g, Role::Random, seed);
                let seeds = seed_set(&g, dot, seed);
                reach(&cascade(&g, &seeds, 0.5, 2, d, seed), seeds.len())
            })
            .sum::<f64>()
            / 50.0
    };
    assert!(mean(5) > mean(1));
}

#[test]
fn heard_counts_distinct_tellers() {
    let g = path(2);
    let s = cascade(&g, &[0], 1.0, 2, 5, 1);
    assert_eq!(s.adopted_at[1], None);
}

#[test]
fn no_same_round_chaining() {
    let g = path(6);
    let s = cascade(&g, &[0], 1.0, 1, 1, 1);
    for k in 0..6 {
        assert_eq!(s.adopted_at[k], Some(k as u32));
    }
}

#[test]
fn stops_when_nobody_is_active() {
    let mut g = Graph::default();
    g.add_node();
    g.add_node();
    let s = cascade(&g, &[0], 1.0, 1, 3, 1);
    assert!(s.per_round.len() <= 1 + 3);
    assert_eq!(s.adopted_at[1], None);
}

#[test]
fn seed_set_is_capped() {
    let g = build("scale-free", 1).graph;
    let deg = g.degrees();
    let hub = role_dot(&g, Role::Hub, 1);
    let s = seed_set(&g, hub, 1);
    assert_eq!(s.len(), 1 + MAX_SEED_NEIGHBOURS);
    assert_eq!(s[0], hub);
    assert!(s[1..].iter().all(|v| g.neighbors(hub).contains(v)));
    assert_eq!(s, seed_set(&g, hub, 1));
    let small = (0..g.n_nodes() as u32)
        .find(|&u| deg[u as usize] <= 6)
        .unwrap();
    assert_eq!(seed_set(&g, small, 1).len(), 1 + g.degree(small));
}

#[test]
fn reach_without_outsiders_is_zero() {
    let g = path(2);
    let s = cascade(&g, &[0, 1], 1.0, 1, 1, 1);
    assert_eq!(reach(&s, 2), 0.0);
}

#[test]
fn texts_match_across_languages() {
    let (de, en) = (texts("de"), texts("en"));
    assert!(de.roles.keys().eq(en.roles.keys()));
    for t in [&de, &en] {
        assert_eq!(t.theta_help.len(), 3);
        assert_eq!(t.roles.len(), ROLES.len());
        for r in ROLES {
            assert!(
                t.roles.get(r).is_some_and(|l| !l.is_empty()),
                "role {r} has no label"
            );
        }
        for s in [
            &t.title,
            &t.lead,
            &t.p_label,
            &t.theta_label,
            &t.d_label,
            &t.seed_note,
            &t.reach_label,
            &t.tap_hint,
            &t.takeaway,
            &t.source,
            &t.report_link,
            &t.film_link,
        ] {
            assert!(
                !s.is_empty() && !s.contains('{') && !s.contains('$'),
                "plain text only: {s}"
            );
        }
    }
}

/// The report drops a "core" role: on every structure the most central core (max coreness,
/// ties to the highest degree) holds a dot of maximum degree, so core picks the hub.
#[test]
fn core_coincides_with_the_hub() {
    for kind in network_success_sim::structures::KINDS {
        let seeds: Vec<u64> = if kind == "hierarchical" {
            vec![1]
        } else {
            (1..=10).collect()
        };
        for s in seeds {
            let g = build(kind, s).graph;
            let (deg, core) = (g.degrees(), coreness(&g));
            let kmax = *core.iter().max().unwrap();
            let core_deg = (0..g.n_nodes())
                .filter(|&u| core[u] == kmax)
                .map(|u| deg[u])
                .max()
                .unwrap();
            assert_eq!(core_deg, *deg.iter().max().unwrap(), "{kind} seed {s}");
        }
    }
}

/// The report explains θ = 3 failing in the small world by the rewired links: on the bare
/// ring (no rewiring) a seeded neighbourhood convinces everyone at θ = 3, p = 1.
#[test]
fn bare_ring_carries_three_friends() {
    let g = watts_strogatz(625, 6, 0.0, 1);
    let seeds = seed_set(&g, 0, 1);
    assert_eq!(seeds.len(), 7);
    let s = cascade(&g, &seeds, 1.0, 3, 1, 1);
    assert_eq!(reach(&s, seeds.len()), 1.0);
}

#[test]
fn parents_form_a_tree() {
    let g = star();
    let s = cascade(&g, &[0], 1.0, 1, 1, 1);
    assert_eq!(s.parent[0], None);
    for l in 1..=10 {
        assert_eq!(s.parent[l], Some(0));
    }
}

#[test]
fn star_virality() {
    let s = cascade(&star(), &[0], 1.0, 1, 1, 1);
    let v = structural_virality(&s).expect("one root");
    assert!((v - 100.0 / 55.0).abs() < 1e-9);
}

#[test]
fn path_virality() {
    let s = cascade(&path(10), &[0], 1.0, 1, 1, 1);
    let v = structural_virality(&s).expect("one root");
    assert!((v - 11.0 / 3.0).abs() < 1e-9);
}

#[test]
fn virality_needs_one_root() {
    let g = star();
    let seeds = seed_set(&g, 0, 1);
    let s = cascade(&g, &seeds, 1.0, 1, 1, 1);
    assert_eq!(structural_virality(&s), None);
}

#[test]
fn dot_mode_is_one_seed() {
    let g = watts_strogatz(100, 6, 0.05, 1);
    assert_eq!(start_set(&g, 5, SeedMode::Dot, 1), vec![5]);
    assert_eq!(
        start_set(&g, 5, SeedMode::Neighbourhood, 1),
        seed_set(&g, 5, 1)
    );
    assert_eq!(SeedMode::parse("dot"), Some(SeedMode::Dot));
    assert_eq!(
        SeedMode::parse("neighbourhood"),
        Some(SeedMode::Neighbourhood)
    );
    assert_eq!(SeedMode::parse("x"), None);
}

#[test]
fn parent_is_theta_th_teller() {
    let mut g = Graph::default();
    for _ in 0..4 {
        g.add_node();
    }
    for u in 0..3 {
        g.add_edge(u, 3);
    }
    let s = cascade(&g, &[0, 1, 2], 1.0, 2, 1, 1);
    assert_eq!(s.parent[3], Some(1));
}

#[test]
fn virality_is_none_for_a_lone_seed() {
    let g = star();
    let s = cascade(&g, &[0], 0.0, 1, 1, 1);
    assert_eq!(structural_virality(&s), None);
}

#[test]
fn film_row_is_reproducible() {
    let g = build("scale-free", FILM_NET_SEED).graph;
    let row = || {
        let seed = run_seed(FILM_NET_SEED, 7);
        let dot = role_dot(&g, Role::parse("hub").unwrap(), seed);
        let start = start_set(&g, dot, SeedMode::Dot, seed);
        let s = cascade(&g, &start, 0.1, 1, 1, seed);
        (dot, reach(&s, start.len()), structural_virality(&s))
    };
    assert_eq!(row(), row());
}
