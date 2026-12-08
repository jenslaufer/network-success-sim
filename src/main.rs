use clap::{Parser, ValueEnum};
use network_success_sim::{er, export, net, stats};
use std::{fs, io::BufWriter, path::Path, path::PathBuf};

#[derive(Clone, ValueEnum)]
enum Model {
    /// Barabási–Albert: growth + preferential attachment
    Ba,
    /// Erdős–Rényi with the same number of edges as BA(n, m)
    Er,
}

/// Grow a network headless and export it as CSV.
#[derive(Parser)]
struct Args {
    #[arg(long, value_enum, default_value_t = Model::Ba)]
    model: Model,
    /// Final number of nodes
    #[arg(long, default_value_t = 100_000)]
    n: usize,
    /// Edges per newcomer (BA); ER gets the same total edge count
    #[arg(long, default_value_t = 3)]
    m: usize,
    #[arg(long, default_value_t = 1)]
    seed: u64,
    /// Node table (BA only): id, birth, degree
    #[arg(long)]
    out: Option<PathBuf>,
    /// Edge list: from, to
    #[arg(long)]
    edges: Option<PathBuf>,
}

fn create(path: &Path) -> std::io::Result<BufWriter<fs::File>> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir)?;
    }
    Ok(BufWriter::new(fs::File::create(path)?))
}

fn main() -> std::io::Result<()> {
    let a = Args::parse();
    let ba_state =
        matches!(a.model, Model::Ba).then(|| net::run(&net::NetParams::ba(a.n, a.m, a.seed)));
    let graph = match &ba_state {
        Some(s) => s.graph.clone(),
        None => er::random_graph(a.n, net::NetParams::ba(a.n, a.m, a.seed).edges(), a.seed),
    };
    if let Some(p) = &a.out {
        let s = ba_state.as_ref().expect("--out needs --model ba");
        export::write_nodes_csv(s, &mut create(p)?)?;
    }
    if let Some(p) = &a.edges {
        export::write_edges_csv(&graph, &mut create(p)?)?;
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
