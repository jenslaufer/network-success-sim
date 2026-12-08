//! Network metrics for the live view. Exact algorithms, meant for up to a few thousand nodes;
//! large runs are measured in R/igraph.

use crate::graph::Graph;
use std::collections::{BTreeMap, VecDeque};

/// Complementary cumulative distribution: (x, share of values >= x), ascending x.
pub fn ccdf(values: &[f64]) -> Vec<(f64, f64)> {
    let mut v = values.to_vec();
    v.sort_by(f64::total_cmp);
    let n = v.len() as f64;
    let mut out: Vec<(f64, f64)> = Vec::new();
    for (i, &x) in v.iter().enumerate() {
        if out.last().is_none_or(|&(last, _)| last != x) {
            out.push((x, (v.len() - i) as f64 / n));
        }
    }
    out
}

/// Breadth-first distances from `s` (-1 = unreachable).
fn bfs(g: &Graph, s: u32) -> Vec<i64> {
    let mut dist = vec![-1; g.n_nodes()];
    dist[s as usize] = 0;
    let mut q = VecDeque::from([s]);
    while let Some(u) = q.pop_front() {
        for &v in g.neighbors(u) {
            if dist[v as usize] < 0 {
                dist[v as usize] = dist[u as usize] + 1;
                q.push_back(v);
            }
        }
    }
    dist
}

/// Number of node pairs per shortest-path length; index = distance. Unreachable pairs are left out.
pub fn distance_counts(g: &Graph) -> Vec<usize> {
    let mut counts = vec![0];
    for s in 0..g.n_nodes() as u32 {
        for (t, &d) in bfs(g, s).iter().enumerate() {
            if t as u32 > s && d > 0 {
                let d = d as usize;
                if counts.len() <= d {
                    counts.resize(d + 1, 0);
                }
                counts[d] += 1;
            }
        }
    }
    counts
}

/// Share of a node's neighbour pairs that are linked themselves (0 below degree 2).
pub fn local_clustering(g: &Graph) -> Vec<f64> {
    (0..g.n_nodes() as u32)
        .map(|u| {
            let nb = g.neighbors(u);
            let k = nb.len();
            if k < 2 {
                return 0.0;
            }
            let links = nb
                .iter()
                .enumerate()
                .flat_map(|(i, &a)| nb[i + 1..].iter().map(move |&b| (a, b)))
                .filter(|&(a, b)| g.has_edge(a, b))
                .count();
            links as f64 / (k * (k - 1) / 2) as f64
        })
        .collect()
}

/// Brandes' algorithm. Share of shortest paths between other node pairs that pass through each node
/// (normalised by (n-1)(n-2)/2).
pub fn betweenness(g: &Graph) -> Vec<f64> {
    let n = g.n_nodes();
    let mut bc = vec![0.0; n];
    for s in 0..n {
        let mut order = Vec::with_capacity(n);
        let mut preds: Vec<Vec<usize>> = vec![Vec::new(); n];
        let mut sigma = vec![0.0; n];
        let mut dist = vec![-1i64; n];
        sigma[s] = 1.0;
        dist[s] = 0;
        let mut q = VecDeque::from([s]);
        while let Some(u) = q.pop_front() {
            order.push(u);
            for &v in g.neighbors(u as u32) {
                let v = v as usize;
                if dist[v] < 0 {
                    dist[v] = dist[u] + 1;
                    q.push_back(v);
                }
                if dist[v] == dist[u] + 1 {
                    sigma[v] += sigma[u];
                    preds[v].push(u);
                }
            }
        }
        let mut delta = vec![0.0; n];
        for &w in order.iter().rev() {
            for &v in &preds[w] {
                delta[v] += sigma[v] / sigma[w] * (1.0 + delta[w]);
            }
            if w != s {
                bc[w] += delta[w];
            }
        }
    }
    // each pair was counted from both ends
    let pairs = ((n.saturating_sub(1)) * (n.saturating_sub(2)) / 2).max(1) as f64;
    bc.iter().map(|b| b / 2.0 / pairs).collect()
}

/// k-core number: peel the node of lowest remaining degree, repeatedly.
pub fn coreness(g: &Graph) -> Vec<usize> {
    let n = g.n_nodes();
    let mut deg = g.degrees();
    let mut core = vec![0; n];
    let mut removed = vec![false; n];
    let mut k = 0;
    for _ in 0..n {
        let u = (0..n)
            .filter(|&u| !removed[u])
            .min_by_key(|&u| deg[u])
            .expect("node left");
        k = k.max(deg[u]);
        core[u] = k;
        removed[u] = true;
        for &v in g.neighbors(u as u32) {
            if !removed[v as usize] {
                deg[v as usize] -= 1;
            }
        }
    }
    core
}

/// Mean degree of each node's neighbours (0 for isolated nodes).
pub fn neighbour_degree(g: &Graph) -> Vec<f64> {
    (0..g.n_nodes() as u32)
        .map(|u| {
            let nb = g.neighbors(u);
            if nb.is_empty() {
                return 0.0;
            }
            nb.iter().map(|&v| g.degree(v) as f64).sum::<f64>() / nb.len() as f64
        })
        .collect()
}

/// Mean of a per-node value for each degree: (degree, mean), ascending degree.
pub fn mean_by_degree(g: &Graph, values: &[f64]) -> Vec<(f64, f64)> {
    let mut groups: BTreeMap<usize, (f64, usize)> = BTreeMap::new();
    for (u, &x) in values.iter().enumerate() {
        let e = groups.entry(g.degree(u as u32)).or_default();
        e.0 += x;
        e.1 += 1;
    }
    groups
        .into_iter()
        .map(|(k, (sum, c))| (k as f64, sum / c as f64))
        .collect()
}

/// Share of all edge ends held by the top `frac` of nodes (by degree).
pub fn top_share(degrees: &[usize], frac: f64) -> f64 {
    let mut d = degrees.to_vec();
    d.sort_unstable_by(|a, b| b.cmp(a));
    let top = ((d.len() as f64 * frac).ceil() as usize)
        .max(1)
        .min(d.len());
    let total = d.iter().sum::<usize>().max(1) as f64;
    d[..top].iter().sum::<usize>() as f64 / total
}

/// Degree assortativity: Pearson correlation of the degrees at both ends of each edge
/// (Newman 2002). Negative: hubs link to small nodes. NaN if all degrees are equal.
pub fn assortativity(g: &Graph) -> f64 {
    let (mut s1, mut s2, mut sxy, mut n) = (0.0, 0.0, 0.0, 0.0);
    for u in 0..g.n_nodes() as u32 {
        let x = g.degree(u) as f64;
        for &v in g.neighbors(u) {
            let y = g.degree(v) as f64;
            s1 += x;
            s2 += x * x;
            sxy += x * y;
            n += 1.0;
        }
    }
    let mean = s1 / n;
    (sxy / n - mean * mean) / (s2 / n - mean * mean)
}
