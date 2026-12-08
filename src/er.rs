//! Erdős–Rényi G(n, M): the null model. Same size as a BA network, but every
//! node pair is equally likely to be linked — no growth, no preferential attachment.

use crate::graph::Graph;
use rand::{Rng, SeedableRng, rngs::StdRng};

pub fn random_graph(n: usize, edges: usize, seed: u64) -> Graph {
    assert!(edges <= n * (n - 1) / 2, "too many edges for n");
    let mut rng = StdRng::seed_from_u64(seed);
    let mut g = Graph::default();
    for _ in 0..n {
        g.add_node();
    }
    while g.n_edges() < edges {
        add_random_edge(&mut g, &mut rng);
    }
    g
}

/// Links one uniformly random unlinked pair (rejection sampling; fine for sparse graphs).
pub fn add_random_edge(g: &mut Graph, rng: &mut StdRng) {
    let n = g.n_nodes() as u32;
    loop {
        let (u, v) = (rng.random_range(0..n), rng.random_range(0..n));
        if u != v && !g.has_edge(u, v) {
            g.add_edge(u, v);
            return;
        }
    }
}
