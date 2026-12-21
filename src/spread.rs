//! Spreading an idea: an independent cascade with a threshold. A dot that adopts is active
//! for `d` rounds. In each active round it tells every neighbour that has not adopted; a
//! telling succeeds with probability `p`. A dot adopts once `theta` distinct neighbours
//! have told it successfully (`heard` counts those neighbours, not tellings).

use crate::graph::Graph;
use crate::metrics::coreness;
use rand::seq::IndexedRandom;
use rand::{Rng, SeedableRng, rngs::StdRng};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub const ROLES: [&str; 3] = ["hub", "edge", "random"];
pub const MAX_SEED_NEIGHBOURS: usize = 6;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Role {
    Hub,
    Edge,
    Random,
}

impl Role {
    pub fn parse(s: &str) -> Option<Role> {
        match s {
            "hub" => Some(Role::Hub),
            "edge" => Some(Role::Edge),
            "random" => Some(Role::Random),
            _ => None,
        }
    }
}

/// The dot a role picks. Hub: highest degree. Edge: lowest coreness, then lowest degree.
/// Ties fall to a uniform draw by `seed`.
pub fn role_dot(g: &Graph, role: Role, seed: u64) -> u32 {
    let n = g.n_nodes();
    let deg = g.degrees();
    let core = coreness(g);
    // Lower key wins.
    let key = |u: usize| -> (i64, i64) {
        match role {
            Role::Hub => (-(deg[u] as i64), 0),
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

/// The dot first, then up to `MAX_SEED_NEIGHBOURS` of its neighbours, drawn uniformly by
/// `seed`. A dot with fewer neighbours brings all of them, in adjacency order.
pub fn seed_set(g: &Graph, dot: u32, seed: u64) -> Vec<u32> {
    let nb = g.neighbors(dot);
    let mut set = vec![dot];
    if nb.len() <= MAX_SEED_NEIGHBOURS {
        set.extend_from_slice(nb);
    } else {
        let mut rng = StdRng::seed_from_u64(seed);
        set.extend(nb.choose_multiple(&mut rng, MAX_SEED_NEIGHBOURS).copied());
    }
    set
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SeedMode {
    /// The dot and up to `MAX_SEED_NEIGHBOURS` of its neighbours.
    Neighbourhood,
    /// The dot alone.
    Dot,
}

impl SeedMode {
    pub fn parse(s: &str) -> Option<SeedMode> {
        match s {
            "neighbourhood" => Some(SeedMode::Neighbourhood),
            "dot" => Some(SeedMode::Dot),
            _ => None,
        }
    }
}

/// The dots that start the spread: the dot alone, or its seed neighbourhood.
pub fn start_set(g: &Graph, dot: u32, mode: SeedMode, seed: u64) -> Vec<u32> {
    match mode {
        SeedMode::Dot => vec![dot],
        SeedMode::Neighbourhood => seed_set(g, dot, seed),
    }
}

pub struct Spread {
    /// The teller whose success completed the adoption (the `theta`-th distinct teller);
    /// seeds have `None`.
    pub parent: Vec<Option<u32>>,
    /// Round of adoption per dot; seeds have round 0.
    pub adopted_at: Vec<Option<u32>>,
    /// New adopters per round, up to the last round in which any dot was active;
    /// `per_round[0]` is the seed count. Trailing zeros are possible.
    pub per_round: Vec<u32>,
}

/// An adopter is active in the `d` rounds after its adoption round. In each active round it
/// tells every neighbour that has not adopted; a telling succeeds with probability `p`.
/// A dot adopts once `theta` distinct neighbours have told it successfully, in that round,
/// and is active from the next round on.
pub fn cascade(g: &Graph, seeds: &[u32], p: f64, theta: u32, d: u32, seed: u64) -> Spread {
    let n = g.n_nodes();
    let mut rng = StdRng::seed_from_u64(seed);
    let mut adopted_at: Vec<Option<u32>> = vec![None; n];
    let mut parent: Vec<Option<u32>> = vec![None; n];
    let mut tellers: Vec<Vec<u32>> = vec![Vec::new(); n];
    let mut adopters: Vec<u32> = seeds.to_vec();
    adopters.sort_unstable();
    adopters.dedup();
    for &s in &adopters {
        adopted_at[s as usize] = Some(0);
    }
    let mut per_round = vec![adopters.len() as u32];
    let mut round = 0;
    // Adopters stay in `adopters` (ascending) until their d rounds are over.
    while !adopters.is_empty() {
        round += 1;
        let mut new = Vec::new();
        for &u in &adopters {
            for &v in g.neighbors(u) {
                if adopted_at[v as usize].is_some() || rng.random::<f64>() >= p {
                    continue;
                }
                let heard = &mut tellers[v as usize];
                if !heard.contains(&u) {
                    heard.push(u);
                    if heard.len() as u32 >= theta {
                        adopted_at[v as usize] = Some(round);
                        parent[v as usize] = Some(u);
                        new.push(v);
                    }
                }
            }
        }
        per_round.push(new.len() as u32);
        adopters.retain(|&u| adopted_at[u as usize].is_some_and(|a| round < a + d));
        adopters.extend(new);
        adopters.sort_unstable();
    }
    Spread {
        parent,
        adopted_at,
        per_round,
    }
}

/// Adopters outside the seeds, as a share of the dots outside the seeds.
pub fn reach(s: &Spread, n_seeds: usize) -> f64 {
    let adopted = s.adopted_at.iter().flatten().count();
    let outside = s.adopted_at.len() - n_seeds;
    if outside == 0 {
        return 0.0;
    }
    (adopted - n_seeds) as f64 / outside as f64
}

/// Structural virality: the mean shortest-path distance over all pairs of adopters in the
/// parent tree. `None` unless exactly one dot has round 0, or if fewer than 2 dots adopted.
pub fn structural_virality(s: &Spread) -> Option<f64> {
    let n = s.adopted_at.iter().flatten().count();
    let mut roots = (0..s.adopted_at.len()).filter(|&u| s.adopted_at[u] == Some(0));
    let root = roots.next()?;
    if roots.next().is_some() || n < 2 {
        return None;
    }
    let mut children: Vec<Vec<usize>> = vec![Vec::new(); s.parent.len()];
    for (v, p) in s.parent.iter().enumerate() {
        if let Some(p) = p {
            children[*p as usize].push(v);
        }
    }
    // Preorder in queue (BFS) order; reversed, every child precedes its parent.
    let mut order = vec![root];
    let mut i = 0;
    while i < order.len() {
        order.extend_from_slice(&children[order[i]]);
        i += 1;
    }
    let mut size = vec![1usize; s.parent.len()];
    let mut sum = 0.0;
    for &v in order.iter().skip(1).rev() {
        sum += (size[v] * (n - size[v])) as f64;
        size[s.parent[v].expect("non-root has a parent") as usize] += size[v];
    }
    Some(sum / (n * (n - 1) / 2) as f64)
}

/// Texts of the spreading page (content/spread.<lang>.toml): plain text.
#[derive(Debug, Serialize, Deserialize)]
pub struct Texts {
    pub title: String,
    pub lead: String,
    pub p_label: String,
    pub theta_label: String,
    /// One line per need for persuasion: 1, 2, 3 friends.
    pub theta_help: Vec<String>,
    pub d_label: String,
    /// Role id (see ROLES) -> label.
    pub roles: BTreeMap<String, String>,
    pub seed_note: String,
    pub reach_label: String,
    pub tap_hint: String,
    /// What the report found, for someone placing an idea or a product.
    pub takeaway: String,
    pub source: String,
    /// The report in this language, relative to the site root.
    pub report_link: String,
    /// Label of the link to the film.
    pub film_link: String,
}

pub fn texts(lang: &str) -> Texts {
    let src = match lang {
        "de" => include_str!("../content/spread.de.toml"),
        "en" => include_str!("../content/spread.en.toml"),
        _ => panic!("unknown language {lang}"),
    };
    toml::from_str(src).unwrap_or_else(|e| panic!("content/spread.{lang}.toml: {e}"))
}
