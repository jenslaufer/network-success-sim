//! Simulation core for the web app. krABMaga's schedule grows the network
//! (same `NetState` as the headless runs); JS draws it and the explanation panel.
//! Structured data crosses as JSON strings, node data as typed arrays.

use krabmaga::engine::{schedule::Schedule, state::State};
use network_success_sim::explain::{self, METRICS};
use network_success_sim::film;
use network_success_sim::net::{Model, NetParams, NetState};
use network_success_sim::series;
use network_success_sim::spread::{self as sp, Role};
use network_success_sim::structures;
use std::collections::BTreeMap;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct Sim {
    state: NetState,
    schedule: Schedule,
}

#[wasm_bindgen]
impl Sim {
    /// `model`: "ba", "er" or "fitness".
    #[wasm_bindgen(constructor)]
    pub fn new(model: &str, n: u32, m: u32, seed: u32) -> Sim {
        let model = match model {
            "ba" => Model::Ba,
            "er" => Model::Er,
            "fitness" => Model::Fitness,
            _ => panic!("unknown model {model}"),
        };
        let params = NetParams {
            model,
            n: n as usize,
            m: m as usize,
            seed: seed.into(),
        };
        let mut state = NetState::new(params);
        let mut schedule = Schedule::new();
        state.init(&mut schedule);
        Sim { state, schedule }
    }

    /// Up to `steps` growth steps; true once the network is complete.
    pub fn step(&mut self, steps: u32) -> bool {
        for _ in 0..steps {
            if self.state.is_complete() {
                break;
            }
            self.schedule.step(&mut self.state);
        }
        self.state.is_complete()
    }

    pub fn n_nodes(&self) -> u32 {
        self.state.graph.n_nodes() as u32
    }

    /// Every edge once, as flat pairs [u0, v0, u1, v1, …] with u < v.
    pub fn edges(&self) -> Vec<u32> {
        let g = &self.state.graph;
        (0..g.n_nodes() as u32)
            .flat_map(|u| {
                g.neighbors(u)
                    .iter()
                    .filter(move |&&v| v > u)
                    .flat_map(move |&v| [u, v])
            })
            .collect()
    }

    pub fn degrees(&self) -> Vec<u32> {
        self.state
            .graph
            .degrees()
            .into_iter()
            .map(|k| k as u32)
            .collect()
    }

    pub fn fitness(&self) -> Vec<f64> {
        self.state.fitness.clone()
    }

    /// Step at which each node arrived.
    pub fn birth(&self) -> Vec<u32> {
        self.state.birth.iter().map(|&b| b as u32).collect()
    }

    /// The live numbers for one metric's texts: {"name": "formatted value"}.
    /// German uses a decimal comma, English a point.
    pub fn facts(&self, metric: &str, lang: &str) -> String {
        let facts: BTreeMap<_, _> = explain::facts(metric, &self.state)
            .into_iter()
            .map(|(k, v)| (k, if lang == "en" { v.replace(',', ".") } else { v }))
            .collect();
        serde_json::to_string(&facts).expect("facts json")
    }

    /// The chart for one metric; raw values, log axes flagged.
    pub fn series(&self, metric: &str) -> String {
        serde_json::to_string(&series::compute(metric, &self.state)).expect("series json")
    }
}

/// All panel texts (content/explain.<lang>.toml) as JSON.
#[wasm_bindgen]
pub fn texts(lang: &str) -> String {
    serde_json::to_string(&explain::texts(lang)).expect("texts json")
}

/// The five laws of success (content/laws.<lang>.toml) as JSON.
#[wasm_bindgen]
pub fn laws(lang: &str) -> String {
    serde_json::to_string(&explain::laws(lang)).expect("laws json")
}

/// The tour chapters (content/story.<lang>.toml) as JSON.
#[wasm_bindgen]
pub fn story(lang: &str) -> String {
    serde_json::to_string(&explain::story(lang)).expect("story json")
}

/// Metric ids in menu order.
#[wasm_bindgen]
pub fn metric_ids() -> String {
    serde_json::to_string(&METRICS).expect("metric json")
}

/// One network structure, built whole: {n, edges: flat pairs in drawing order, facts, charts}.
#[wasm_bindgen]
pub fn structure(kind: &str, seed: u32) -> String {
    let b = structures::build(kind, seed.into());
    let edges: Vec<u32> = b.order.iter().flat_map(|&(u, v)| [u, v]).collect();
    serde_json::json!({
        "n": b.graph.n_nodes(),
        "edges": edges,
        "facts": structures::facts(&b.graph),
        "charts": structures::series(&b.graph),
    })
    .to_string()
}

/// Structure ids in page order.
#[wasm_bindgen]
pub fn structure_kinds() -> String {
    serde_json::to_string(&structures::KINDS).expect("kinds json")
}

/// The structures page texts (content/structures.<lang>.toml) as JSON.
#[wasm_bindgen]
pub fn structure_texts(lang: &str) -> String {
    serde_json::to_string(&structures::texts(lang)).expect("structure texts json")
}

/// The dot a role picks in one structure.
/// `role`: "hub", "edge" or "random".
#[wasm_bindgen]
pub fn spread_role_dot(kind: &str, net_seed: u32, role: &str, seed: u32) -> u32 {
    let role = Role::parse(role).unwrap_or_else(|| panic!("unknown role {role}"));
    let b = structures::build(kind, net_seed.into());
    sp::role_dot(&b.graph, role, seed.into())
}

fn parse_mode(mode: &str) -> sp::SeedMode {
    sp::SeedMode::parse(mode).unwrap_or_else(|| panic!("unknown mode {mode}"))
}

/// One cascade from `dot` (alone, or with its neighbours; `mode` "dot" or "neighbourhood"):
/// {seeds, adopted_at (-1 = never), parent (-1 = none), per_round, reach, virality (null = none)}.
#[wasm_bindgen]
pub fn spread(
    kind: &str,
    net_seed: u32,
    dot: u32,
    p: f64,
    theta: u32,
    d: u32,
    seed: u32,
    mode: &str,
) -> String {
    let mode = parse_mode(mode);
    let g = structures::build(kind, net_seed.into()).graph;
    let seeds = sp::start_set(&g, dot, mode, seed.into());
    let s = sp::cascade(&g, &seeds, p, theta, d, seed.into());
    cascade_json(&seeds, &s).to_string()
}

/// A cascade as {seeds, adopted_at (-1 = never), parent (-1 = none), per_round, reach, virality (null = none)}.
fn cascade_json(seeds: &[u32], s: &sp::Spread) -> serde_json::Value {
    let ids = |v: &[Option<u32>]| v.iter().map(|a| a.map_or(-1, i64::from)).collect::<Vec<_>>();
    serde_json::json!({
        "seeds": seeds,
        "adopted_at": ids(&s.adopted_at),
        "parent": ids(&s.parent),
        "per_round": s.per_round,
        "reach": sp::reach(s, seeds.len()),
        "virality": sp::structural_virality(s),
    })
}

/// Run `run` of one film setting (`film::film_run` on the film's network): the JSON of `spread`
/// plus `dot` (the role's dot) and `net_seed` (the network to draw: `structure(kind, net_seed)`).
#[wasm_bindgen]
pub fn film_spread(kind: &str, role: &str, p: f64, theta: u32, d: u32, mode: &str, run: u32) -> String {
    let role = Role::parse(role).unwrap_or_else(|| panic!("unknown role {role}"));
    let mode = parse_mode(mode);
    let g = structures::build(kind, film::FILM_NET_SEED).graph;
    let (dot, start, s) = film::film_run(&g, role, p, theta, d, mode, film::FILM_NET_SEED, run.into());
    let mut j = cascade_json(&start, &s);
    j["dot"] = dot.into();
    j["net_seed"] = film::FILM_NET_SEED.into();
    j.to_string()
}

/// Reaches of runs 0..`runs` of one film setting on the film's network, seeded as in `src/bin/film.rs`.
#[wasm_bindgen]
pub fn spread_reaches(
    kind: &str,
    role: &str,
    p: f64,
    theta: u32,
    d: u32,
    mode: &str,
    runs: u32,
) -> String {
    let role = Role::parse(role).unwrap_or_else(|| panic!("unknown role {role}"));
    let mode = parse_mode(mode);
    let g = structures::build(kind, film::FILM_NET_SEED).graph;
    let reaches: Vec<f64> = (0..runs)
        .map(|r| {
            let (_, start, s) =
                film::film_run(&g, role, p, theta, d, mode, film::FILM_NET_SEED, r.into());
            sp::reach(&s, start.len())
        })
        .collect();
    serde_json::to_string(&reaches).expect("reaches json")
}

/// The film's texts (content/film.<lang>.toml) as JSON.
#[wasm_bindgen]
pub fn film_texts(lang: &str) -> String {
    serde_json::to_string(&film::texts(lang)).expect("film texts json")
}

/// The spreading page's texts (content/spread.<lang>.toml) as JSON.
#[wasm_bindgen]
pub fn spread_texts(lang: &str) -> String {
    serde_json::to_string(&sp::texts(lang)).expect("spread texts json")
}

/// Role ids in menu order.
#[wasm_bindgen]
pub fn spread_roles() -> String {
    serde_json::to_string(&sp::ROLES).expect("roles json")
}
