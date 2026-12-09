//! Robustness: remove nodes one by one and track the giant component
//! (Albert, Jeong & Barabási 2000). Random failure vs. targeted attack on hubs.

use crate::graph::Graph;
use rand::{SeedableRng, rngs::StdRng, seq::SliceRandom};

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Strategy {
    /// Failure: nodes drop out in random order.
    Random,
    /// Attack: highest initial degree first (ties: lower id first).
    Degree,
}

pub fn removal_order(g: &Graph, strategy: Strategy, seed: u64) -> Vec<u32> {
    let mut order: Vec<u32> = (0..g.n_nodes() as u32).collect();
    match strategy {
        Strategy::Random => order.shuffle(&mut StdRng::seed_from_u64(seed)),
        Strategy::Degree => order.sort_by_key(|&u| std::cmp::Reverse(g.degree(u))),
    }
    order
}

/// out[i] = size of the largest component after removing the first i nodes of `order`.
/// Adds the nodes back in reverse order with union–find (Newman & Ziff 2000): O(E·α(N)).
pub fn giant_after_removal(g: &Graph, order: &[u32]) -> Vec<usize> {
    let n = g.n_nodes();
    let mut parent: Vec<usize> = (0..n).collect();
    let mut size = vec![1; n];
    let mut present = vec![false; n];
    let mut giant = 0;
    let mut out = vec![0; n + 1];
    for (i, &u) in order.iter().enumerate().rev() {
        let u = u as usize;
        present[u] = true;
        giant = giant.max(1);
        for &v in g.neighbors(u as u32) {
            let v = v as usize;
            if present[v] {
                let (a, b) = (find(&mut parent, u), find(&mut parent, v));
                if a != b {
                    let (big, small) = if size[a] >= size[b] { (a, b) } else { (b, a) };
                    parent[small] = big;
                    size[big] += size[small];
                    giant = giant.max(size[big]);
                }
            }
        }
        out[i] = giant;
    }
    out
}

fn find(parent: &mut [usize], mut x: usize) -> usize {
    while parent[x] != x {
        parent[x] = parent[parent[x]];
        x = parent[x];
    }
    x
}
