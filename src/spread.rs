//! Spreading an idea: an independent cascade with a threshold. Every adopter tells each
//! neighbour once, in the round after it adopted. A telling succeeds with probability `p`
//! and adds one to what the neighbour has heard; a dot adopts once it has heard `theta` times.

use crate::graph::Graph;
use crate::metrics::coreness;
use rand::seq::IndexedRandom;
use rand::{Rng, SeedableRng, rngs::StdRng};

pub const ROLES: [&str; 4] = ["hub", "core", "edge", "random"];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Role {
    Hub,
    Core,
    Edge,
    Random,
}

impl Role {
    pub fn parse(s: &str) -> Option<Role> {
        match s {
            "hub" => Some(Role::Hub),
            "core" => Some(Role::Core),
            "edge" => Some(Role::Edge),
            "random" => Some(Role::Random),
            _ => None,
        }
    }
}

/// The dot a role picks. Hub: highest degree. Core: highest coreness, then degree.
/// Edge: lowest coreness, then degree. Ties fall to a uniform draw by `seed`.
pub fn role_dot(g: &Graph, role: Role, seed: u64) -> u32 {
    let n = g.n_nodes();
    let deg = g.degrees();
    let core = coreness(g);
    // Lower key wins.
    let key = |u: usize| -> (i64, i64) {
        match role {
            Role::Hub => (-(deg[u] as i64), 0),
            Role::Core => (-(core[u] as i64), -(deg[u] as i64)),
            Role::Edge => (core[u] as i64, deg[u] as i64),
            Role::Random => (0, 0),
        }
    };
    let best = (0..n).map(key).min().expect("empty graph");
    let tied: Vec<u32> = (0..n)
        .filter(|&u| key(u) == best)
        .map(|u| u as u32)
        .collect();
    *tied
        .choose(&mut StdRng::seed_from_u64(seed))
        .expect("tied dot")
}

/// The dot first, then its neighbours.
pub fn seed_set(g: &Graph, dot: u32) -> Vec<u32> {
    std::iter::once(dot)
        .chain(g.neighbors(dot).iter().copied())
        .collect()
}

pub struct Spread {
    /// Round of adoption per dot; seeds have round 0.
    pub adopted_at: Vec<Option<u32>>,
    /// New adopters per round; `per_round[0]` is the seed count.
    pub per_round: Vec<u32>,
}

pub fn cascade(g: &Graph, seeds: &[u32], p: f64, theta: u32, seed: u64) -> Spread {
    let mut rng = StdRng::seed_from_u64(seed);
    let mut adopted_at: Vec<Option<u32>> = vec![None; g.n_nodes()];
    let mut heard = vec![0u32; g.n_nodes()];
    let mut frontier: Vec<u32> = seeds.to_vec();
    frontier.sort_unstable();
    frontier.dedup();
    for &s in &frontier {
        adopted_at[s as usize] = Some(0);
    }
    let mut per_round = vec![frontier.len() as u32];
    let mut round = 0;
    while !frontier.is_empty() {
        round += 1;
        let mut next = Vec::new();
        for &u in &frontier {
            for &v in g.neighbors(u) {
                if adopted_at[v as usize].is_some() {
                    continue;
                }
                if rng.random::<f64>() < p {
                    heard[v as usize] += 1;
                    if heard[v as usize] >= theta {
                        adopted_at[v as usize] = Some(round);
                        next.push(v);
                    }
                }
            }
        }
        next.sort_unstable();
        if next.is_empty() {
            break;
        }
        per_round.push(next.len() as u32);
        frontier = next;
    }
    Spread {
        adopted_at,
        per_round,
    }
}

/// Adopters outside the seeds, as a share of the dots outside the seeds.
pub fn reach(s: &Spread, n_seeds: usize) -> f64 {
    let adopted = s.adopted_at.iter().flatten().count();
    let outside = s.adopted_at.len() - n_seeds;
    (adopted - n_seeds) as f64 / outside as f64
}
