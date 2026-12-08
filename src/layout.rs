//! Force-directed layout (Fruchterman–Reingold) for watching small networks grow.
//! For viewing only: O(N²) per iteration, meant for a few hundred nodes.

use crate::graph::Graph;
use rand::{Rng, SeedableRng, rngs::StdRng};

pub struct Layout {
    pub pos: Vec<[f32; 2]>,
    width: f32,
    height: f32,
    /// Step-size factor: 1 after growth, cools each iteration so the picture comes to rest.
    heat: f32,
    rng: StdRng,
    edges: usize,
}

const COOLING: f32 = 0.99;

impl Layout {
    pub fn new(width: f32, height: f32, seed: u64) -> Self {
        Layout {
            pos: Vec::new(),
            width,
            height,
            heat: 1.0,
            rng: StdRng::seed_from_u64(seed),
            edges: 0,
        }
    }

    /// Place new nodes next to their first placed neighbour, else in the centre;
    /// isolated nodes anywhere.
    /// start over if the graph was reset. New nodes or edges wake the layout.
    pub fn sync(&mut self, g: &Graph) {
        if g.n_nodes() < self.pos.len() || g.n_edges() < self.edges {
            self.pos.clear();
        }
        if g.n_nodes() > self.pos.len() || g.n_edges() != self.edges {
            self.heat = 1.0;
        }
        self.edges = g.n_edges();
        for u in self.pos.len()..g.n_nodes() {
            let anchor = g
                .neighbors(u as u32)
                .iter()
                .find(|&&v| (v as usize) < self.pos.len())
                .map(|&v| self.pos[v as usize]);
            let p = match anchor {
                Some(a) => {
                    let mut jitter = || self.rng.random_range(-10.0..10.0);
                    [a[0] + jitter(), a[1] + jitter()]
                }
                None if g.degree(u as u32) > 0 => [self.width / 2.0, self.height / 2.0],
                None => [
                    self.rng.random_range(0.0..self.width),
                    self.rng.random_range(0.0..self.height),
                ],
            };
            self.pos.push(self.clamp(p));
        }
    }

    /// One iteration: all pairs repel, edges attract.
    pub fn relax(&mut self, g: &Graph) {
        let n = self.pos.len().min(g.n_nodes());
        if n == 0 {
            return;
        }
        let k = (0.5 * self.width * self.height / n as f32).sqrt();
        let mut disp = vec![[0.0f32; 2]; n];
        for i in 0..n {
            for j in i + 1..n {
                let (d, len) = self.delta(i, j);
                let f = k * k / len;
                for a in 0..2 {
                    disp[i][a] += d[a] / len * f;
                    disp[j][a] -= d[a] / len * f;
                }
            }
            for &v in g.neighbors(i as u32) {
                let j = v as usize;
                if j > i && j < n {
                    let (d, len) = self.delta(i, j);
                    let f = len * len / k;
                    for a in 0..2 {
                        disp[i][a] -= d[a] / len * f;
                        disp[j][a] += d[a] / len * f;
                    }
                }
            }
        }
        let max_step = 0.05 * k * self.heat;
        self.heat *= COOLING;
        for (i, d) in disp.iter().enumerate() {
            let len = (d[0] * d[0] + d[1] * d[1]).sqrt().max(1e-6);
            let s = len.min(max_step) / len;
            let p = [self.pos[i][0] + d[0] * s, self.pos[i][1] + d[1] * s];
            self.pos[i] = self.clamp(p);
        }
    }

    fn delta(&self, i: usize, j: usize) -> ([f32; 2], f32) {
        let d = [
            self.pos[i][0] - self.pos[j][0],
            self.pos[i][1] - self.pos[j][1],
        ];
        (d, (d[0] * d[0] + d[1] * d[1]).sqrt().max(0.01))
    }

    fn clamp(&self, p: [f32; 2]) -> [f32; 2] {
        let m = 5.0;
        [
            p[0].clamp(m, self.width - m),
            p[1].clamp(m, self.height - m),
        ]
    }
}
