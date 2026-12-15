//! Four network structures side by side, all with 625 dots: random, small-world, scale-free and
//! hierarchical. Each is built whole; `order` is the sequence the web app draws its links in.
//! The page shows their structure; it measures nothing the reports rely on.

use crate::graph::Graph;
use crate::metrics;
use crate::net::{Model, NetParams, run};
use crate::series::Series;
use rand::seq::SliceRandom;
use rand::{Rng, SeedableRng, rngs::StdRng};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;

pub const KINDS: [&str; 4] = ["random", "small-world", "scale-free", "hierarchical"];
/// 5^4: the hierarchical model after three replications.
pub const N: usize = 625;
/// Contacts per dot in random, small-world and scale-free (the hierarchical model fixes its own).
const K: usize = 6;
/// Rewiring probability of the small world: well inside Watts & Strogatz's small-world range.
const P: f64 = 0.05;

pub struct Built {
    pub graph: Graph,
    /// Every edge once, in drawing order.
    pub order: Vec<(u32, u32)>,
}

pub fn build(kind: &str, seed: u64) -> Built {
    let mut rng = StdRng::seed_from_u64(seed);
    match kind {
        "random" => {
            let g = crate::er::random_graph(N, N * K / 2, seed);
            let mut order = edges(&g);
            order.shuffle(&mut rng);
            Built { graph: g, order }
        }
        "small-world" => {
            let (graph, order) = ws(N, K, P, seed);
            Built { graph, order }
        }
        "scale-free" => {
            let g = run(&NetParams {
                model: Model::Ba,
                n: N,
                m: K / 2,
                seed,
            })
            .graph;
            by_arrival(g)
        }
        "hierarchical" => by_arrival(hierarchical(3)),
        _ => panic!("unknown structure {kind}"),
    }
}

/// Edges as (u, v) with u < v, in node order.
fn edges(g: &Graph) -> Vec<(u32, u32)> {
    (0..g.n_nodes() as u32)
        .flat_map(|u| {
            g.neighbors(u)
                .iter()
                .filter(move |&&v| v > u)
                .map(move |&v| (u, v))
        })
        .collect()
}

/// Draw order: a link appears with its younger dot, so the network grows dot by dot.
fn by_arrival(graph: Graph) -> Built {
    let mut order = edges(&graph);
    order.sort_by_key(|&(u, v)| (v, u));
    Built { graph, order }
}

/// Watts–Strogatz: a ring where each dot links to its k nearest; each link's far end moves to a
/// random dot with probability p.
pub fn watts_strogatz(n: usize, k: usize, p: f64, seed: u64) -> Graph {
    ws(n, k, p, seed).0
}

/// Graph plus draw order: the ring links that stayed, then the shortcuts.
fn ws(n: usize, k: usize, p: f64, seed: u64) -> (Graph, Vec<(u32, u32)>) {
    assert!(k % 2 == 0 && k < n, "need an even k < n");
    let mut rng = StdRng::seed_from_u64(seed);
    let mut g = Graph::default();
    for _ in 0..n {
        g.add_node();
    }
    let ring: Vec<(u32, u32)> = (1..=k / 2)
        .flat_map(|j| (0..n).map(move |u| (u as u32, ((u + j) % n) as u32)))
        .collect();
    for &(u, v) in &ring {
        g.add_edge(u, v);
    }
    let mut shortcuts = Vec::new();
    for &(u, v) in &ring {
        if rng.random::<f64>() >= p || g.degree(u) >= n - 1 {
            continue;
        }
        let w = loop {
            let w = rng.random_range(0..n as u32);
            if w != u && !g.has_edge(u, w) {
                break w;
            }
        };
        g.remove_edge(u, v);
        g.add_edge(u, w);
        shortcuts.push((u, w));
    }
    // a shortcut may land on a pair whose ring link moved away earlier: list it once, as a shortcut
    let short: HashSet<(u32, u32)> = shortcuts
        .iter()
        .map(|&(u, w)| (u.min(w), u.max(w)))
        .collect();
    let mut order: Vec<_> = ring
        .into_iter()
        .filter(|&(u, v)| g.has_edge(u, v) && !short.contains(&(u.min(v), u.max(v))))
        .collect();
    // round the ring: by the dot each link starts from (stable, so nearest first)
    order.sort_by_key(|&(u, _)| u);
    order.extend(shortcuts);
    (g, order)
}

/// Ravasz–Barabási: a fully linked module of 5 (dot 0 its centre); each level makes four copies
/// of everything and links the copies' bottom dots to dot 0.
pub fn hierarchical(levels: u32) -> Graph {
    let mut g = Graph::default();
    for _ in 0..5 {
        g.add_node();
    }
    for u in 0..5 {
        for v in 0..u {
            g.add_edge(u, v);
        }
    }
    let mut bottom: Vec<u32> = (1..5).collect();
    for _ in 0..levels {
        let n = g.n_nodes() as u32;
        let base = edges(&g);
        let mut next = Vec::new();
        for c in 1..=4 {
            for _ in 0..n {
                g.add_node();
            }
            for &(u, v) in &base {
                g.add_edge(u + c * n, v + c * n);
            }
            for &b in &bottom {
                g.add_edge(0, b + c * n);
                next.push(b + c * n);
            }
        }
        bottom = next;
    }
    g
}

/// What the page lists per structure.
#[derive(Serialize, Debug)]
pub struct Facts {
    pub nodes: usize,
    pub links: usize,
    pub mean_degree: f64,
    pub max_degree: usize,
    /// Mean local clustering.
    pub clustering: f64,
    /// Mean shortest path over connected pairs.
    pub distance: f64,
    pub diameter: usize,
}

pub fn facts(g: &Graph) -> Facts {
    let d = metrics::distance_counts(g);
    let pairs = d.iter().sum::<usize>().max(1) as f64;
    let c = metrics::local_clustering(g);
    Facts {
        nodes: g.n_nodes(),
        links: g.n_edges(),
        mean_degree: 2.0 * g.n_edges() as f64 / g.n_nodes() as f64,
        max_degree: g.degrees().into_iter().max().unwrap_or(0),
        clustering: c.iter().sum::<f64>() / c.len().max(1) as f64,
        distance: d
            .iter()
            .enumerate()
            .map(|(k, &c)| (k * c) as f64)
            .sum::<f64>()
            / pairs,
        diameter: d.len() - 1,
    }
}

/// The two charts: share of dots with at least k contacts, and mean clustering by contacts.
#[derive(Serialize)]
pub struct Charts {
    pub degree: Series,
    pub clustering: Series,
}

pub fn series(g: &Graph) -> Charts {
    let degrees: Vec<f64> = g.degrees().into_iter().map(|k| k as f64).collect();
    let log = |points: Vec<(f64, f64)>| Series {
        points: points
            .into_iter()
            .filter(|&(x, y)| x > 0.0 && y > 0.0)
            .map(|(x, y)| [x, y])
            .collect(),
        log_x: true,
        log_y: true,
        ..Default::default()
    };
    Charts {
        degree: log(metrics::ccdf(&degrees)),
        clustering: log(metrics::mean_by_degree(g, &metrics::local_clustering(g))),
    }
}

/// One structure's text (content/structures.<lang>.toml).
#[derive(Deserialize, Serialize)]
pub struct Kind {
    pub id: String,
    /// What the network outlines: none or hub.
    pub mark: String,
    pub name: String,
    /// The model's name in the literature.
    pub science: String,
    pub lead: String,
    pub how: String,
    pub numbers: String,
    #[serde(rename = "where")]
    pub where_: String,
    pub takeaway: String,
    pub source: String,
}

impl Kind {
    pub fn templates(&self) -> Vec<&str> {
        vec![
            &self.name,
            &self.science,
            &self.lead,
            &self.how,
            &self.numbers,
            &self.where_,
            &self.takeaway,
            &self.source,
        ]
    }
}

#[derive(Deserialize)]
struct Kinds {
    kind: Vec<Kind>,
}

pub fn texts(lang: &str) -> Vec<Kind> {
    let src = match lang {
        "de" => include_str!("../content/structures.de.toml"),
        "en" => include_str!("../content/structures.en.toml"),
        _ => panic!("unknown language {lang}"),
    };
    let k: Kinds =
        toml::from_str(src).unwrap_or_else(|e| panic!("content/structures.{lang}.toml: {e}"));
    k.kind
}
