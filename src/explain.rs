//! Explanations at three depths (everyday, understanding, mathematics), per metric and model,
//! Barabási's five laws of success, and the tour. Texts live in `content/*.{de,en}.toml`;
//! `{name}` placeholders are filled from `facts`, `$…$` is TeX rendered by the web app.

use crate::net::NetState;
use crate::{metrics, stats};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Text languages; each has `content/explain.<lang>.toml` and `content/laws.<lang>.toml`.
pub const LANGS: [&str; 2] = ["de", "en"];

/// Metric ids, in menu order; each is a table in `content/explain.<lang>.toml`.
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
    /// One compare-strip row: one live number, at most 40 characters.
    pub compare: String,
    /// "What it means for you", per model.
    pub takeaway: PerModel,
    /// What Explore outlines in the network: none, top5 or hub.
    pub mark: Option<String>,
    #[serde(flatten)]
    pub text: PerModel,
}

#[derive(Deserialize, Serialize)]
pub struct Understand {
    pub label: String,
    pub summary: String,
    pub measures: String,
    pub reading: String,
    /// Chart axis labels: x, y.
    pub axes: [String; 2],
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
            &e.compare,
            &e.text.ba,
            &e.text.er,
            &e.text.fitness,
            &e.takeaway.ba,
            &e.takeaway.er,
            &e.takeaway.fitness,
            &u.summary,
            &u.measures,
            &u.reading,
            &u.text.ba,
            &u.text.er,
            &u.text.fitness,
            &m.text.ba,
            &m.text.er,
            &m.text.fitness,
        ]
    }
}

/// One of the five laws: what it says, and what this simulation shows of it.
#[derive(Deserialize, Serialize)]
pub struct Law {
    pub title: String,
    /// Card title, at most 12 words.
    pub short: String,
    pub says: String,
    /// What a person can do with it, at most 20 words.
    pub takeaway: String,
    /// Plain-text citation.
    pub source: String,
    pub formula: Option<String>,
    /// Per model, with live numbers from the degree `facts`; `None`: not simulated yet.
    pub here: Option<PerModel>,
}

impl Law {
    pub fn templates(&self) -> Vec<&str> {
        let mut t = vec![self.title.as_str(), &self.short, &self.says, &self.takeaway];
        t.extend(self.formula.as_deref());
        if let Some(h) = &self.here {
            t.extend([h.ba.as_str(), &h.er, &h.fitness]);
        }
        t
    }
}

#[derive(Deserialize)]
struct Laws {
    law: Vec<Law>,
}

/// One tour chapter: it sets model and metric and frames that metric's everyday text.
#[derive(Deserialize, Serialize)]
pub struct Chapter {
    pub model: String,
    /// None for the closing chapter, which shows the laws.
    pub metric: Option<String>,
    /// What the network outlines once complete: none, top5 or hub.
    pub mark: String,
    /// Numbers of the laws this chapter illustrates.
    #[serde(default)]
    pub laws: Vec<u8>,
    pub title: String,
    pub lead: String,
    pub takeaway: String,
    /// Plain-text citation of the chapter's claim.
    pub source: String,
}

impl Chapter {
    pub fn templates(&self) -> Vec<&str> {
        vec![&self.title, &self.lead, &self.takeaway]
    }
}

#[derive(Deserialize)]
struct Story {
    chapter: Vec<Chapter>,
}

pub fn texts(lang: &str) -> HashMap<String, MetricText> {
    let src = match lang {
        "de" => include_str!("../content/explain.de.toml"),
        "en" => include_str!("../content/explain.en.toml"),
        _ => panic!("unknown language {lang}"),
    };
    toml::from_str(src).unwrap_or_else(|e| panic!("content/explain.{lang}.toml: {e}"))
}

pub fn laws(lang: &str) -> Vec<Law> {
    let src = match lang {
        "de" => include_str!("../content/laws.de.toml"),
        "en" => include_str!("../content/laws.en.toml"),
        _ => panic!("unknown language {lang}"),
    };
    let laws: Laws =
        toml::from_str(src).unwrap_or_else(|e| panic!("content/laws.{lang}.toml: {e}"));
    laws.law
}

/// The tour, in chapter order.
pub fn story(lang: &str) -> Vec<Chapter> {
    let src = match lang {
        "de" => include_str!("../content/story.de.toml"),
        "en" => include_str!("../content/story.en.toml"),
        _ => panic!("unknown language {lang}"),
    };
    let story: Story =
        toml::from_str(src).unwrap_or_else(|e| panic!("content/story.{lang}.toml: {e}"));
    story.chapter
}

/// Replace each `{name}` by its value; TeX between dollars keeps its braces.
pub fn fill(template: &str, values: &[(&str, String)]) -> String {
    let text = |part: &str| {
        values.iter().fold(part.to_string(), |s, (k, v)| {
            s.replace(&format!("{{{k}}}"), v)
        })
    };
    template
        .split('$')
        .enumerate()
        .map(|(i, part)| {
            if i % 2 == 0 {
                text(part)
            } else {
                part.to_string()
            }
        })
        .collect::<Vec<_>>()
        .join("$")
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
            let deg_max = deg.iter().copied().max().unwrap_or(0) as f64;
            vec![
                ("n", de(n, 0)),
                ("kmax", de(deg_max, 0)),
                ("kmax_pred", de(m as f64 * n.sqrt(), 0)),
                ("mean", de(k_mean, 1)),
                ("var", de(var, 1)),
                // law 2: how far success outgrows the average
                ("ratio", de(deg_max / k_mean.max(f64::MIN_POSITIVE), 0)),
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
