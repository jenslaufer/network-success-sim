use crate::graph::Graph;
use crate::net::NetState;
use std::io::{self, Write};

/// One row per node: id, step it joined, final degree, fitness.
pub fn write_nodes_csv(s: &NetState, out: &mut impl Write) -> io::Result<()> {
    writeln!(out, "id,birth,degree,fitness")?;
    for (id, k) in s.graph.degrees().into_iter().enumerate() {
        writeln!(out, "{id},{},{k},{}", s.birth[id], s.fitness[id])?;
    }
    Ok(())
}

/// One row per undirected edge, smaller id first.
pub fn write_edges_csv(g: &Graph, out: &mut impl Write) -> io::Result<()> {
    writeln!(out, "from,to")?;
    for u in 0..g.n_nodes() as u32 {
        for &v in g.neighbors(u).iter().filter(|&&v| v > u) {
            writeln!(out, "{u},{v}")?;
        }
    }
    Ok(())
}
