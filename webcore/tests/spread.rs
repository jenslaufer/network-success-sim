use network_success_sim::film::{FILM_NET_SEED, film_run, run_seed};
use network_success_sim::spread::{
    ROLES, Role, SeedMode, cascade, reach, role_dot, seed_set, start_set, structural_virality,
};
use network_success_sim::structures::build;
use webcore::{film_spread, film_texts, spread, spread_reaches, spread_role_dot, spread_roles};

#[test]
fn spread_matches_core() {
    let g = build("small-world", 1).graph;
    let j: serde_json::Value =
        serde_json::from_str(&spread("small-world", 1, 5, 0.3, 2, 3, 9, "neighbourhood")).unwrap();
    let seeds = seed_set(&g, 5, 9);
    let s = cascade(&g, &seeds, 0.3, 2, 3, 9);
    let at: Vec<i64> = s
        .adopted_at
        .iter()
        .map(|a| a.map_or(-1, i64::from))
        .collect();
    let got: Vec<i64> = j["adopted_at"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v.as_i64().unwrap())
        .collect();
    assert_eq!(got, at);
    let seeds_json: Vec<u32> = j["seeds"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v.as_u64().unwrap() as u32)
        .collect();
    assert_eq!(seeds_json, seeds);
    let per: Vec<u32> = j["per_round"]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v.as_u64().unwrap() as u32)
        .collect();
    assert_eq!(per, s.per_round);
    assert!((j["reach"].as_f64().unwrap() - reach(&s, seeds.len())).abs() < 1e-12);
}

#[test]
fn role_dot_matches_core() {
    let g = build("scale-free", 2).graph;
    assert_eq!(
        spread_role_dot("scale-free", 2, "hub", 4),
        role_dot(&g, Role::Hub, 4)
    );
}

#[test]
fn roles_as_json() {
    let r: Vec<String> = serde_json::from_str(&spread_roles()).unwrap();
    assert_eq!(r, ROLES);
}

#[test]
#[should_panic(expected = "unknown role")]
fn rejects_unknown_roles() {
    spread_role_dot("random", 1, "king", 1);
}

#[test]
fn reaches_match_library_runs() {
    let g = build("scale-free", FILM_NET_SEED).graph;
    let got: Vec<f64> = serde_json::from_str(&spread_reaches(
        "scale-free",
        "hub",
        0.1,
        1,
        1,
        "dot",
        200,
    ))
    .unwrap();
    assert_eq!(got.len(), 200);
    for (r, v) in got.iter().enumerate() {
        let seed = run_seed(FILM_NET_SEED, r as u64);
        let dot = role_dot(&g, Role::Hub, seed);
        let s = cascade(&g, &[dot], 0.1, 1, 1, seed);
        // serde_json parses floats without exact round trip.
        assert!((*v - reach(&s, 1)).abs() < 1e-12, "run {r}");
    }
}

#[test]
fn spread_dot_mode_has_parents() {
    let j: serde_json::Value =
        serde_json::from_str(&spread("scale-free", 1, 5, 0.3, 1, 1, 9, "dot")).unwrap();
    assert_eq!(j["parent"].as_array().unwrap().len(), 625);
    let at = j["adopted_at"].as_array().unwrap();
    assert_eq!(at.iter().filter(|a| a.as_i64() == Some(0)).count(), 1);
    assert_eq!(j["seeds"].as_array().unwrap().len(), 1);
    let g = build("scale-free", 1).graph;
    let start = start_set(&g, 5, SeedMode::Dot, 9);
    let s = cascade(&g, &start, 0.3, 1, 1, 9);
    match structural_virality(&s) {
        Some(v) => assert!((j["virality"].as_f64().unwrap() - v).abs() < 1e-12),
        None => assert!(j["virality"].is_null()),
    }
}

#[test]
fn reaches_match_library_runs_neighbourhood() {
    let g = build("small-world", FILM_NET_SEED).graph;
    let got: Vec<f64> = serde_json::from_str(&spread_reaches(
        "small-world",
        "edge",
        0.2,
        2,
        3,
        "neighbourhood",
        20,
    ))
    .unwrap();
    assert_eq!(got.len(), 20);
    for (r, v) in got.iter().enumerate() {
        let seed = run_seed(FILM_NET_SEED, r as u64);
        let dot = role_dot(&g, Role::Edge, seed);
        let start = start_set(&g, dot, SeedMode::Neighbourhood, seed);
        let s = cascade(&g, &start, 0.2, 2, 3, seed);
        assert!((*v - reach(&s, start.len())).abs() < 1e-12, "run {r}");
    }
}

#[test]
fn film_texts_as_json() {
    let j: serde_json::Value = serde_json::from_str(&film_texts("en")).unwrap();
    assert!(!j["scenes"].as_array().unwrap().is_empty());
}

#[test]
#[should_panic(expected = "unknown mode")]
fn rejects_unknown_modes() {
    spread("random", 1, 1, 0.1, 1, 1, 1, "king");
}

fn ints(v: &serde_json::Value) -> Vec<i64> {
    v.as_array().unwrap().iter().map(|x| x.as_i64().unwrap()).collect()
}

#[test]
fn film_spread_matches_film_run() {
    let cases = [
        ("scale-free", "hub", 0.1, 1, 1, SeedMode::Dot, "dot", 3),
        ("small-world", "edge", 0.5, 2, 3, SeedMode::Neighbourhood, "neighbourhood", 7),
    ];
    for (kind, role, p, theta, d, mode, mode_name, run) in cases {
        let j: serde_json::Value =
            serde_json::from_str(&film_spread(kind, role, p, theta, d, mode_name, run)).unwrap();
        let g = build(kind, FILM_NET_SEED).graph;
        let (dot, start, s) =
            film_run(&g, Role::parse(role).unwrap(), p, theta, d, mode, FILM_NET_SEED, run.into());
        let opt = |v: &[Option<u32>]| v.iter().map(|a| a.map_or(-1, i64::from)).collect::<Vec<_>>();
        assert_eq!(j["dot"].as_u64(), Some(dot.into()), "{kind}");
        assert_eq!(j["net_seed"].as_u64(), Some(FILM_NET_SEED), "{kind}");
        assert_eq!(ints(&j["seeds"]), start.iter().map(|&x| i64::from(x)).collect::<Vec<_>>(), "{kind}");
        assert_eq!(ints(&j["adopted_at"]), opt(&s.adopted_at), "{kind}");
        assert_eq!(ints(&j["parent"]), opt(&s.parent), "{kind}");
        assert_eq!(ints(&j["per_round"]), s.per_round.iter().map(|&x| i64::from(x)).collect::<Vec<_>>(), "{kind}");
        assert!((j["reach"].as_f64().unwrap() - reach(&s, start.len())).abs() < 1e-12, "{kind}");
        match structural_virality(&s) {
            Some(v) => assert!((j["virality"].as_f64().unwrap() - v).abs() < 1e-12, "{kind}"),
            None => assert!(j["virality"].is_null(), "{kind}"),
        }
    }
}
