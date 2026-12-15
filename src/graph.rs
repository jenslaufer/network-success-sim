/// Undirected simple graph as adjacency lists. Node ids are dense: 0..n.
#[derive(Default, Clone)]
pub struct Graph {
    adj: Vec<Vec<u32>>,
}

impl Graph {
    pub fn add_node(&mut self) -> u32 {
        self.adj.push(Vec::new());
        (self.adj.len() - 1) as u32
    }

    pub fn add_edge(&mut self, u: u32, v: u32) {
        debug_assert!(u != v && !self.has_edge(u, v));
        self.adj[u as usize].push(v);
        self.adj[v as usize].push(u);
    }

    pub fn remove_edge(&mut self, u: u32, v: u32) {
        self.adj[u as usize].retain(|&w| w != v);
        self.adj[v as usize].retain(|&w| w != u);
    }

    pub fn has_edge(&self, u: u32, v: u32) -> bool {
        self.adj[u as usize].contains(&v)
    }

    pub fn neighbors(&self, u: u32) -> &[u32] {
        &self.adj[u as usize]
    }

    pub fn degree(&self, u: u32) -> usize {
        self.adj[u as usize].len()
    }

    pub fn degrees(&self) -> Vec<usize> {
        self.adj.iter().map(Vec::len).collect()
    }

    pub fn n_nodes(&self) -> usize {
        self.adj.len()
    }

    pub fn n_edges(&self) -> usize {
        self.adj.iter().map(Vec::len).sum::<usize>() / 2
    }
}
