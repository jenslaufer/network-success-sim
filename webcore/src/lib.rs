//! Simulation core for the web app. krABMaga's schedule grows the network
//! (same `NetState` as the headless runs); JS draws it and the explanation panel.
//! Structured data crosses as JSON strings, node data as typed arrays.

use krabmaga::engine::{schedule::Schedule, state::State};
use network_success_sim::explain::{self, METRICS};
use network_success_sim::net::{Model, NetParams, NetState};
use network_success_sim::series;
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
