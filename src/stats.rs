use std::collections::BTreeMap;

/// Number of nodes per degree, sorted by degree.
pub fn degree_counts(degrees: &[usize]) -> BTreeMap<usize, usize> {
    let mut c = BTreeMap::new();
    for &k in degrees {
        *c.entry(k).or_insert(0) += 1;
    }
    c
}

/// Discrete power-law exponent by maximum likelihood (Clauset, Shalizi & Newman 2009, eq. 3.7):
/// alpha = 1 + n / sum(ln(k / (kmin - 0.5))) over all k >= kmin.
/// Quick sanity check; the report fits kmin properly with poweRlaw.
pub fn powerlaw_alpha_mle(degrees: &[usize], kmin: usize) -> f64 {
    let tail: Vec<f64> = degrees
        .iter()
        .filter(|&&k| k >= kmin)
        .map(|&k| k as f64)
        .collect();
    let denom = kmin as f64 - 0.5;
    1.0 + tail.len() as f64 / tail.iter().map(|k| (k / denom).ln()).sum::<f64>()
}

/// Share of a Poisson(mean) variable >= k: the degree CCDF of a large Erdős–Rényi network.
pub fn poisson_ccdf(mean: f64, k: usize) -> f64 {
    let (mut term, mut below) = ((-mean).exp(), 0.0);
    for i in 0..k {
        below += term;
        term *= mean / (i + 1) as f64;
    }
    (1.0 - below).max(0.0)
}
