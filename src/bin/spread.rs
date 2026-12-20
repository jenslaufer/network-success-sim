//! Headless sweep for "spreading an idea": kind × role × θ × p × d × net seed × run.
//! Writes `runs.csv` (one row per run) and `curves.csv` (adopters per round, a subset).
use clap::Parser;
use network_success_sim::film::run_seed;
use network_success_sim::spread::{ROLES, Role, cascade, reach, role_dot, seed_set};
use network_success_sim::structures::{KINDS, build};
use std::io::{BufWriter, Write};
use std::{fs, fs::File, path::PathBuf};

const THETAS: [u32; 3] = [1, 2, 3];
const DS: [u32; 5] = [1, 2, 3, 4, 5];
const PS: [f64; 11] = [
    0.01, 0.02, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.7, 1.0,
];
/// Curves are kept only for these p and the first CURVE_RUNS runs.
const CURVE_PS: [f64; 3] = [0.1, 0.3, 0.5];
const CURVE_RUNS: u64 = 20;

/// Sweep the spreading model and write CSVs.
#[derive(Parser)]
struct Args {
    #[arg(long, default_value = "data/spread")]
    out_dir: PathBuf,
    /// Networks per kind (the hierarchical kind is deterministic: one)
    #[arg(long, default_value_t = 10)]
    net_seeds: u64,
    /// Runs per network, role, θ and p
    #[arg(long, default_value_t = 50)]
    runs: u64,
}

fn main() -> std::io::Result<()> {
    let a = Args::parse();
    fs::create_dir_all(&a.out_dir)?;
    let mut runs = BufWriter::new(File::create(a.out_dir.join("runs.csv"))?);
    let mut curves = BufWriter::new(File::create(a.out_dir.join("curves.csv"))?);
    writeln!(runs, "kind,net_seed,role,theta,p,d,run,dot,seeds,reach,rounds")?;
    writeln!(curves, "kind,net_seed,role,theta,p,d,run,round,adopted")?;
    for kind in KINDS {
        let nets = if kind == "hierarchical" { 1 } else { a.net_seeds };
        for net_seed in 1..=nets {
            let g = build(kind, net_seed).graph;
            for name in ROLES {
                let role = Role::parse(name).expect("role");
                for run in 0..a.runs {
                    let seed = run_seed(net_seed, run);
                    let dot = role_dot(&g, role, seed);
                    let seeds = seed_set(&g, dot, seed);
                    for theta in THETAS {
                        for p in PS {
                            for d in DS {
                                let s = cascade(&g, &seeds, p, theta, d, seed);
                                writeln!(
                                    runs,
                                    "{kind},{net_seed},{name},{theta},{p},{d},{run},{dot},{},{},{}",
                                    seeds.len(),
                                    reach(&s, seeds.len()),
                                    s.per_round.len()
                                )?;
                                if run < CURVE_RUNS && CURVE_PS.contains(&p) {
                                    let mut adopted = 0;
                                    for (round, n) in s.per_round.iter().enumerate() {
                                        adopted += n;
                                        writeln!(
                                            curves,
                                            "{kind},{net_seed},{name},{theta},{p},{d},{run},{round},{adopted}"
                                        )?;
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    runs.flush()?;
    curves.flush()
}
