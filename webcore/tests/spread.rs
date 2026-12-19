use network_success_sim::spread::{ROLES, cascade, reach, role_dot, seed_set, Role};
use network_success_sim::structures::build;
use webcore::{spread, spread_role_dot, spread_roles};

#[test]
fn spread_matches_core() {
    let g = build("small-world", 1).graph;
    let j: serde_json::Value =
        serde_json::from_str(&spread("small-world", 1, 5, 0.3, 2, 3, 9)).unwrap();
    let seeds = seed_set(&g, 5, 9);
    let s = cascade(&g, &seeds, 0.3, 2, 3, 9);
    let at: Vec<i64> = s.adopted_at.iter().map(|a| a.map_or(-1, i64::from)).collect();
    let got: Vec<i64> = j["adopted_at"].as_array().unwrap().iter().map(|v| v.as_i64().unwrap()).collect();
    assert_eq!(got, at);
    let seeds_json: Vec<u32> = j["seeds"].as_array().unwrap().iter().map(|v| v.as_u64().unwrap() as u32).collect();
    assert_eq!(seeds_json, seeds);
    let per: Vec<u32> = j["per_round"].as_array().unwrap().iter().map(|v| v.as_u64().unwrap() as u32).collect();
    assert_eq!(per, s.per_round);
    assert!((j["reach"].as_f64().unwrap() - reach(&s, seeds.len())).abs() < 1e-12);
}

#[test]
fn role_dot_matches_core() {
    let g = build("scale-free", 2).graph;
    assert_eq!(spread_role_dot("scale-free", 2, "hub", 4), role_dot(&g, Role::Hub, 4));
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
