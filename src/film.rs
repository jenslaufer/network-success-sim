//! The film's headless grid (`src/bin/film.rs`) and its seed formula.
use crate::spread::SeedMode;

/// The one network per kind that the film shows.
pub const FILM_NET_SEED: u64 = 1;
/// Spreading probabilities of the film sweep.
pub const FILM_PS: [f64; 15] = [
    0.01, 0.02, 0.03, 0.05, 0.07, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.7, 1.0,
];
/// Delays of the film sweep.
pub const FILM_DS: [u32; 2] = [1, 3];
/// Runs per network, role, θ-setting, p and d.
pub const FILM_RUNS: u64 = 200;
/// Threshold and start set: a single dot at θ = 1, the neighbourhood above.
pub const FILM_THETAS: [(u32, SeedMode); 3] = [
    (1, SeedMode::Dot),
    (2, SeedMode::Neighbourhood),
    (3, SeedMode::Neighbourhood),
];

/// Seed of one run, as in the spread sweep.
pub fn run_seed(net_seed: u64, run: u64) -> u64 {
    net_seed * 1_000_003 + run
}
