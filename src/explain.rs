//! Explanations at three depths (everyday, understanding, mathematics), per metric and model.
//! The texts live in `content/explain.toml`; `{name}` placeholders are filled from `facts`.

use crate::net::NetState;
use crate::{metrics, stats};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Metric ids, in menu order; each is a table in `content/explain.toml`.
pub const METRICS: [&str; 6] = [
    "degree",
    "distance",
    "clustering",
    "betweenness",
    "core",
    "neighbour",
];

/// One text per model.
#[derive(Deserialize, Serialize)]
pub struct PerModel {
    pub ba: String,
    pub er: String,
    pub fitness: String,
}

#[derive(Deserialize, Serialize)]
pub struct Everyday {
    /// Plain question used as the menu entry.
    pub question: String,
    pub headline: String,
    /// Fact (a percentage) shown as a bar under the headline.
    pub bar: Option<String>,
    #[serde(flatten)]
    pub text: PerModel,
}

#[derive(Deserialize, Serialize)]
pub struct Understand {
    pub label: String,
    pub summary: String,
    pub measures: String,
    pub reading: String,
    #[serde(flatten)]
    pub text: PerModel,
}

#[derive(Deserialize, Serialize)]
pub struct Maths {
    /// Report section with the derivation, relative to the web root.
    pub link: String,
    /// Report section for the fitness model, where it has its own.
    pub fitness_link: Option<String>,
    #[serde(flatten)]
    pub text: PerModel,
}

#[derive(Deserialize, Serialize)]
pub struct MetricText {
    pub everyday: Everyday,
    pub understand: Understand,
    pub maths: Maths,
}

impl MetricText {
    /// All texts that may contain placeholders.
    pub fn templates(&self) -> Vec<&str> {
        let (e, u, m) = (&self.everyday, &self.understand, &self.maths);
        vec![
            &e.headline,
            &e.text.ba,
            &e.text.er,
            &e.text.fitness,
            &u.summary,
            &u.text.ba,
            &u.text.er,
            &u.text.fitness,
            &m.text.ba,
            &m.text.er,
            &m.text.fitness,
        ]
    }
}

pub fn texts() -> HashMap<String, MetricText> {
    toml::from_str(include_str!("../content/explain.toml")).expect("content/explain.toml")
}

/// Replace each `{name}` by its value.
pub fn fill(template: &str, values: &[(&str, String)]) -> String {
    values.iter().fold(template.to_string(), |s, (k, v)| {
        s.replace(&format!("{{{k}}}"), v)
    })
}

/// German number format; "–" if undefined.
fn de(x: f64, decimals: usize) -> String {
    if x.is_finite() {
        format!("{x:.decimals$}").replace('.', ",")
    } else {
        "–".into()
    }
}

fn mean(v: &[f64]) -> f64 {
    v.iter().sum::<f64>() / v.len().max(1) as f64
}

/// The numbers the texts of one metric refer to, already formatted.
pub fn facts(metric: &str, s: &NetState) -> Vec<(&'static str, String)> {
    let (g, m) = (&s.graph, s.params.m);
    let n = g.n_nodes() as f64;
    let deg = g.degrees();
    let k: Vec<f64> = deg.iter().map(|&k| k as f64).collect();
    let k_mean = mean(&k);
    let ln_n = n.ln();
    match metric {
        "degree" => {
            let var = mean(&k.iter().map(|x| (x - k_mean).powi(2)).collect::<Vec<_>>());
            let kmin = 2 * m;
            // node ids are arrival order; ties go to the older node
            let mut ids: Vec<usize> = (0..deg.len()).collect();
            ids.sort_by_key(|&i| (std::cmp::Reverse(deg[i]), i));
            let top = &ids[..ids.len().min(10)];
            let early = deg.len() / 10;
            let hub = ids.first().copied().unwrap_or(0);
            let eta = |i: usize| s.fitness.get(i).copied().unwrap_or(f64::NAN);
            vec![
                ("n", de(n, 0)),
                ("kmax", de(deg.iter().copied().max().unwrap_or(0) as f64, 0)),
                ("kmax_pred", de(m as f64 * n.sqrt(), 0)),
                ("mean", de(k_mean, 1)),
                ("var", de(var, 1)),
                ("top5", de(100.0 * metrics::top_share(&deg, 0.05), 0)),
                ("gamma", de(stats::powerlaw_alpha_mle(&deg, kmin), 2)),
                ("kmin", kmin.to_string()),
                ("lnn", de(ln_n, 1)),
                ("hub_eta", de(eta(hub), 2)),
                ("hub_rank", (hub + 1).to_string()),
                (
                    "late",
                    top.iter().filter(|&&i| i >= early).count().to_string(),
                ),
                (
                    "fit_top",
                    de(mean(&top.iter().map(|&i| eta(i)).collect::<Vec<_>>()), 2),
                ),
            ]
        }
        "distance" => {
            let counts = metrics::distance_counts(g);
            let pairs = counts.iter().sum::<usize>();
            let avg = counts
                .iter()
                .enumerate()
                .map(|(d, &c)| (d * c) as f64)
                .sum::<f64>()
                / pairs.max(1) as f64;
            let all = (n * (n - 1.0) / 2.0).max(1.0);
            vec![
                ("avg", de(avg, 2)),
                ("diam", (counts.len() - 1).to_string()),
                ("connected", de(100.0 * pairs as f64 / all, 0)),
                ("pred_ba", de(ln_n / ln_n.ln(), 2)),
                ("pred_er", de(ln_n / k_mean.ln(), 2)),
                ("lnn", de(ln_n, 1)),
            ]
        }
        "clustering" => {
            let c = mean(&metrics::local_clustering(g));
            vec![
                ("c", de(c, 3)),
                ("c_pct", de(100.0 * c, 0)),
                ("pred_ba", de(ln_n * ln_n / n, 3)),
                ("pred_er", de(k_mean / n, 3)),
            ]
        }
        "betweenness" => {
            let b = metrics::betweenness(g);
            vec![
                ("top", de(100.0 * b.iter().copied().fold(0.0, f64::max), 1)),
                ("mean", de(100.0 * mean(&b), 2)),
            ]
        }
        "core" => {
            let core = metrics::coreness(g);
            let top = core.iter().copied().max().unwrap_or(0);
            let share = core.iter().filter(|&&c| c == top).count() as f64 / n.max(1.0);
            vec![
                ("kcore", top.to_string()),
                ("core_share", de(100.0 * share, 0)),
                ("m", m.to_string()),
            ]
        }
        "neighbour" => {
            let friend = k.iter().map(|x| x * x).sum::<f64>() / k.iter().sum::<f64>();
            vec![
                ("friend", de(friend, 1)),
                ("mean", de(k_mean, 1)),
                ("r", de(metrics::assortativity(g), 2)),
            ]
        }
        _ => panic!("unknown metric {metric}"),
    }
}
