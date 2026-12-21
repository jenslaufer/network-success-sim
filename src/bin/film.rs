//! Headless runs for the virality film: one network per kind, a single dot (θ = 1) or its
//! neighbourhood (θ = 2, 3). Writes `runs.csv` with reach and structural virality per run.
use clap::Parser;
use network_success_sim::film::{
    FILM_DS, FILM_NET_SEED, FILM_PS, FILM_RUNS, FILM_THETAS, film_run, run_seed,
};
use network_success_sim::spread::{
    ROLES, Role, SeedMode, reach, structural_virality,
};
use network_success_sim::structures::{KINDS, build};
use std::io::{BufWriter, Write};
use std::{fs, fs::File, path::PathBuf};

/// Sweep the film grid and write `runs.csv`.
#[derive(Parser)]
struct Args {
    #[arg(long, default_value = "data/film")]
    out_dir: PathBuf,
    /// Write the voice texts to DIR (`<lang>/<scene-id>.txt`) instead of sweeping.
    #[arg(long)]
    narration: Option<PathBuf>,
}

fn main() -> std::io::Result<()> {
    let a = Args::parse();
    if let Some(dir) = &a.narration {
        return network_success_sim::film::write_narration(dir);
    }
    fs::create_dir_all(&a.out_dir)?;
    let mut out = BufWriter::new(File::create(a.out_dir.join("runs.csv"))?);
    writeln!(
        out,
        "kind,role,p,theta,d,mode,run,seed,dot,seeds,reach,adopters,virality"
    )?;
    for kind in KINDS {
        let g = build(kind, FILM_NET_SEED).graph;
        for name in ROLES {
            let role = Role::parse(name).expect("role");
            for (theta, mode) in FILM_THETAS {
                let mode_name = if mode == SeedMode::Dot {
                    "dot"
                } else {
                    "neighbourhood"
                };
                for p in FILM_PS {
                    for d in FILM_DS {
                        for run in 0..FILM_RUNS {
                            let seed = run_seed(FILM_NET_SEED, run);
                            let (dot, start, s) =
                                film_run(&g, role, p, theta, d, mode, FILM_NET_SEED, run);
                            let adopters = s.adopted_at.iter().flatten().count();
                            let virality = structural_virality(&s)
                                .map(|v| v.to_string())
                                .unwrap_or_default();
                            writeln!(
                                out,
                                "{kind},{name},{p},{theta},{d},{mode_name},{run},{seed},{dot},{},{},{adopters},{virality}",
                                start.len(),
                                reach(&s, start.len())
                            )?;
                        }
                    }
                }
            }
        }
    }
    out.flush()
}
