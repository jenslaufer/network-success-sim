//! Growing networks as a krABMaga simulation. Each step one `Arrival` adds `m` edges:
//! - Barabási–Albert: a new node links to `m` distinct nodes, chosen in proportion to their degree.
//! - Erdős–Rényi null model: all `n` nodes exist from the start; `m` random pairs get linked,
//!   until the edge count equals BA(n, m).
//! - Bianconi–Barabási fitness: like BA, but each node has a fitness η ~ U[0, 1) and is chosen
//!   in proportion to η·k. Fit latecomers can overtake old hubs.

use crate::er::add_random_edge;
use crate::graph::Graph;
use krabmaga::engine::{agent::Agent, schedule::Schedule, state::State};
use rand::{Rng, SeedableRng, rngs::StdRng};
use std::any::Any;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Model {
    Ba,
    Er,
    Fitness,
}

#[derive(Clone, Debug)]
pub struct NetParams {
    pub model: Model,
    pub n: usize,
    pub m: usize,
    pub seed: u64,
}

impl NetParams {
    pub const fn ba(n: usize, m: usize, seed: u64) -> Self {
        NetParams {
            model: Model::Ba,
            n,
            m,
            seed,
        }
    }
    pub const fn er(n: usize, m: usize, seed: u64) -> Self {
        NetParams {
            model: Model::Er,
            n,
            m,
            seed,
        }
    }
    pub const fn fitness(n: usize, m: usize, seed: u64) -> Self {
        NetParams {
            model: Model::Fitness,
            n,
            m,
            seed,
        }
    }
    /// Edges of BA(n, m): seed clique of m+1 nodes, then m per newcomer.
    pub fn edges(&self) -> usize {
        self.m * (self.m + 1) / 2 + (self.n - self.m - 1) * self.m
    }
}

pub struct NetState {
    pub params: NetParams,
    pub graph: Graph,
    /// Step at which each node joined (seed clique: 0).
    pub birth: Vec<u64>,
    /// Attractiveness per node: U[0, 1) in the fitness model, 1 otherwise.
    pub fitness: Vec<f64>,
    /// Every edge endpoint once: a uniform draw from it is a degree-proportional draw.
    endpoints: Vec<u32>,
    rng: StdRng,
    step: u64,
}

impl NetState {
    /// BA and fitness start from a clique of m+1 nodes, so every node has degree >= m.
    /// ER starts with all n nodes and no edges.
    pub fn new(params: NetParams) -> Self {
        assert!(params.m >= 1 && params.n > params.m, "need n > m >= 1");
        let mut s = NetState {
            graph: Graph::default(),
            birth: Vec::with_capacity(params.n),
            fitness: Vec::with_capacity(params.n),
            endpoints: Vec::with_capacity(2 * params.m * params.n),
            rng: StdRng::seed_from_u64(params.seed),
            step: 0,
            params,
        };
        let start = match s.params.model {
            Model::Er => s.params.n,
            Model::Ba | Model::Fitness => s.params.m + 1,
        };
        for _ in 0..start {
            s.add_node();
        }
        if s.params.model != Model::Er {
            for u in 0..start as u32 {
                for v in 0..u {
                    s.link(u, v);
                }
            }
        }
        s
    }

    pub fn is_complete(&self) -> bool {
        self.graph.n_edges() >= self.params.edges()
    }

    /// One step of the chosen model.
    pub fn grow(&mut self) {
        match self.params.model {
            Model::Ba | Model::Fitness => self.add_newcomer(),
            Model::Er => {
                for _ in 0..self
                    .params
                    .m
                    .min(self.params.edges() - self.graph.n_edges())
                {
                    add_random_edge(&mut self.graph, &mut self.rng);
                }
            }
        }
    }

    /// One newcomer attaches preferentially to m distinct nodes.
    /// A degree-proportional draw, kept with probability η, is a draw proportional to η·k.
    pub fn add_newcomer(&mut self) {
        let mut targets = Vec::with_capacity(self.params.m);
        while targets.len() < self.params.m {
            let t = self.endpoints[self.rng.random_range(0..self.endpoints.len())];
            let keep = self.params.model != Model::Fitness
                || self.rng.random::<f64>() < self.fitness[t as usize];
            if keep && !targets.contains(&t) {
                targets.push(t);
            }
        }
        let u = self.add_node();
        for t in targets {
            self.link(u, t);
        }
    }

    fn add_node(&mut self) -> u32 {
        self.birth.push(self.step);
        self.fitness.push(match self.params.model {
            Model::Fitness => self.rng.random(),
            Model::Ba | Model::Er => 1.0,
        });
        self.graph.add_node()
    }

    fn link(&mut self, u: u32, v: u32) {
        self.graph.add_edge(u, v);
        self.endpoints.extend([u, v]);
    }
}

/// The growth process: one step per tick until the network is complete.
#[derive(Clone)]
pub struct Arrival;

impl Agent for Arrival {
    fn step(&mut self, state: &mut dyn State) {
        let s = state
            .as_any_mut()
            .downcast_mut::<NetState>()
            .expect("NetState");
        if !s.is_complete() {
            s.grow();
        }
    }
}

impl State for NetState {
    fn init(&mut self, schedule: &mut Schedule) {
        schedule.schedule_repeating(Box::new(Arrival), 0.0, 0);
    }
    fn update(&mut self, step: u64) {
        self.step = step;
    }
    fn reset(&mut self) {
        *self = NetState::new(self.params.clone());
    }
    fn end_condition(&mut self, _schedule: &mut Schedule) -> bool {
        self.is_complete()
    }
    fn as_any(&self) -> &dyn Any {
        self
    }
    fn as_any_mut(&mut self) -> &mut dyn Any {
        self
    }
    fn as_state(&self) -> &dyn State {
        self
    }
    fn as_state_mut(&mut self) -> &mut dyn State {
        self
    }
}

/// Headless run to completion.
pub fn run(params: &NetParams) -> NetState {
    let mut state = NetState::new(params.clone());
    let mut schedule = Schedule::new();
    state.init(&mut schedule);
    while !state.end_condition(&mut schedule) {
        schedule.step(&mut state);
    }
    state
}
