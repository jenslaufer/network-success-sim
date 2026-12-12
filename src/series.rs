//! What the explanation panel plots per metric: simulation points, optional theory curve,
//! chart type and axes. Raw values; the caller applies log axes. Shared by both web apps.

use crate::metrics;
use crate::net::{Model, NetState};
use crate::stats;
use serde::Serialize;

#[derive(Default, Serialize)]
pub struct Series {
    pub points: Vec<[f64; 2]>,
    pub theory: Vec<[f64; 2]>,
    pub bars: bool,
    pub log_x: bool,
    pub log_y: bool,
    pub x_label: &'static str,
    pub y_label: &'static str,
}

fn positive(points: impl IntoIterator<Item = (f64, f64)>) -> Vec<[f64; 2]> {
    points
        .into_iter()
        .filter(|&(x, y)| x > 0.0 && y > 0.0)
        .map(|(x, y)| [x, y])
        .collect()
}

fn shares(counts: &[usize]) -> Vec<[f64; 2]> {
    let total = counts.iter().sum::<usize>().max(1) as f64;
    counts
        .iter()
        .enumerate()
        .filter(|&(_, &c)| c > 0)
        .map(|(i, &c)| [i as f64, c as f64 / total])
        .collect()
}

/// Per-degree means; isolated nodes (k = 0) cannot sit on a log axis.
fn by_degree(s: &NetState, values: &[f64]) -> Vec<[f64; 2]> {
    metrics::mean_by_degree(&s.graph, values)
        .into_iter()
        .filter(|&(k, _)| k > 0.0)
        .map(|(k, y)| [k, y])
        .collect()
}

pub fn compute(metric: &str, s: &NetState) -> Series {
    let g = &s.graph;
    let degrees: Vec<f64> = g.degrees().into_iter().map(|k| k as f64).collect();
    let k_max = degrees.iter().copied().fold(0.0, f64::max) as usize;
    match metric {
        "degree" => {
            let theory: Vec<(f64, f64)> = match s.params.model {
                Model::Ba => {
                    let m = s.params.m as f64;
                    (s.params.m..=k_max)
                        .map(|k| (k as f64, m * (m + 1.0) / (k as f64 * (k as f64 + 1.0))))
                        .collect()
                }
                Model::Er => {
                    let mean = degrees.iter().sum::<f64>() / degrees.len().max(1) as f64;
                    (1..=k_max + 2)
                        .map(|k| (k as f64, stats::poisson_ccdf(mean, k)))
                        .collect()
                }
                // only an asymptotic law with a log correction
                Model::Fitness => Vec::new(),
            };
            Series {
                points: positive(metrics::ccdf(&degrees)),
                theory: positive(theory),
                log_x: true,
                log_y: true,
                x_label: "Grad k",
                y_label: "Anteil mit Grad ≥ k",
                ..Default::default()
            }
        }
        "distance" => Series {
            points: shares(&metrics::distance_counts(g)),
            bars: true,
            x_label: "Distanz (Schritte)",
            y_label: "Anteil der Paare",
            ..Default::default()
        },
        "clustering" => Series {
            points: by_degree(s, &metrics::local_clustering(g)),
            log_x: true,
            x_label: "Grad k",
            y_label: "Mittleres Clustering",
            ..Default::default()
        },
        "betweenness" => Series {
            points: positive(metrics::ccdf(&metrics::betweenness(g))),
            log_x: true,
            log_y: true,
            x_label: "Betweenness",
            y_label: "Anteil mit Wert ≥ x",
            ..Default::default()
        },
        "core" => {
            let core = metrics::coreness(g);
            let mut counts = vec![0; core.iter().max().map_or(1, |c| c + 1)];
            for c in core {
                counts[c] += 1;
            }
            Series {
                points: shares(&counts),
                bars: true,
                x_label: "Kernzahl",
                y_label: "Anteil der Knoten",
                ..Default::default()
            }
        }
        "neighbour" => Series {
            points: by_degree(s, &metrics::neighbour_degree(g)),
            log_x: true,
            x_label: "Eigener Grad k",
            y_label: "Grad der Nachbarn",
            ..Default::default()
        },
        _ => panic!("unknown metric {metric}"),
    }
}
