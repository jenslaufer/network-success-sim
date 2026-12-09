use clap::{Parser, ValueEnum};
use network_success_sim::robust::{Strategy, giant_after_removal, removal_order};
use network_success_sim::{export, net, stats};
use std::io::{BufWriter, Write};
use std::{fs, path::Path, path::PathBuf};

#[derive(Clone, ValueEnum)]
enum Model {
    /// Barabási–Albert: growth + preferential attachment
    Ba,
    /// Erdős–Rényi with the same number of edges as BA(n, m)
    Er,
    /// Bianconi–Barabási: preferential attachment weighted by fitness η ~ U[0, 1)
    Fitness,
}

/// Grow a network headless and export it as CSV.
#[derive(Parser)]
struct Args {
    #[arg(long, value_enum, default_value_t = Model::Ba)]
    model: Model,
    /// Final number of nodes
    #[arg(long, default_value_t = 100_000)]
    n: usize,
    /// Edges per newcomer (BA, fitness); ER gets the same total edge count
    #[arg(long, default_value_t = 3)]
    m: usize,
    #[arg(long, default_value_t = 1)]
    seed: u64,
    /// Node table: id, birth, degree, fitness
    #[arg(long)]
    out: Option<PathBuf>,
    /// Edge list: from, to
    #[arg(long)]
    edges: Option<PathBuf>,
    /// Giant component while removing nodes: strategy, removed, giant
    #[arg(long)]
    attack: Option<PathBuf>,
}

fn create(path: &Path) -> std::io::Result<BufWriter<fs::File>> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    Ok(BufWriter::new(fs::File::create(path)?))
}

fn main() -> std::io::Result<()> {
    let a = Args::parse();
    let params = match a.model {
        Model::Ba => net::NetParams::ba(a.n, a.m, a.seed),
        Model::Er => net::NetParams::er(a.n, a.m, a.seed),
        Model::Fitness => net::NetParams::fitness(a.n, a.m, a.seed),
    };
    let state = net::run(&params);
    let graph = &state.graph;
    if let Some(p) = &a.out {
        export::write_nodes_csv(&state, &mut create(p)?)?;
    }
    if let Some(p) = &a.edges {
        export::write_edges_csv(graph, &mut create(p)?)?;
    }
    if let Some(p) = &a.attack {
        let mut w = create(p)?;
        writeln!(w, "strategy,removed,giant")?;
        for (name, s) in [("random", Strategy::Random), ("degree", Strategy::Degree)] {
            let giant = giant_after_removal(graph, &removal_order(graph, s, a.seed));
            for (i, g) in giant.iter().enumerate() {
                writeln!(w, "{name},{i},{g}")?;
            }
        }
    }
    let d = graph.degrees();
    println!(
        "n={} edges={} k_max={} alpha_mle(kmin=10)={:.3}",
        graph.n_nodes(),
        graph.n_edges(),
        d.iter().max().unwrap(),
        stats::powerlaw_alpha_mle(&d, 10),
    );
    Ok(())
}
