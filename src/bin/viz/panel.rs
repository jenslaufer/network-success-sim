//! Right-hand panel: one network metric, explained at three depths (texts: content/explain.toml).

use bevy::prelude::*;
use bevy_egui::{EguiContexts, egui};
use egui_plot::{Bar, BarChart, GridMark, Legend, Line, Plot, Points};
use krabmaga::visualization::wrappers::ActiveState;
use network_success_sim::explain::{self, MetricText, PerModel, fill};
use network_success_sim::net::{Model, NetParams, NetState};
use network_success_sim::{graph::Graph, metrics, stats};
use std::collections::HashMap;
use std::ops::RangeInclusive;

const BLUE: egui::Color32 = egui::Color32::from_rgb(0x25, 0x7d, 0xe0);
const ORANGE: egui::Color32 = egui::Color32::from_rgb(0xf4, 0x72, 0x30);
const WIDTH: f32 = 320.0;

#[derive(Clone, Copy, PartialEq)]
enum Metric {
    Degree,
    Distance,
    Clustering,
    Betweenness,
    Core,
    Neighbour,
}

impl Metric {
    const ALL: [Metric; 6] = [
        Metric::Degree,
        Metric::Distance,
        Metric::Clustering,
        Metric::Betweenness,
        Metric::Core,
        Metric::Neighbour,
    ];

    /// Table name in content/explain.toml.
    fn id(self) -> &'static str {
        explain::METRICS[self as usize]
    }
}

/// How deep the panel explains: plain consequences, the distribution, the mathematics.
#[derive(Clone, Copy, PartialEq)]
enum Level {
    Everyday,
    Understand,
    Maths,
}

impl Level {
    const ALL: [Level; 3] = [Level::Everyday, Level::Understand, Level::Maths];

    fn label(self) -> &'static str {
        match self {
            Level::Everyday => "Alltag",
            Level::Understand => "Verstehen",
            Level::Maths => "Mathematik",
        }
    }
}

fn model_label(model: Model) -> &'static str {
    match model {
        Model::Ba => "Barabási–Albert",
        Model::Er => "Zufallsnetz",
        Model::Fitness => "Fitness",
    }
}

fn model_rule(model: Model) -> &'static str {
    match model {
        Model::Ba => "Jeder Neue verbindet sich bevorzugt mit gut Vernetzten.",
        Model::Er => {
            "Alle Knoten sind von Anfang an da. Zufällige Paare werden verbunden, \
             bis es so viele Kanten gibt wie im BA-Netz."
        }
        Model::Fitness => {
            "Jeder Neue verbindet sich bevorzugt mit gut Vernetzten, die zugleich fit sind. \
             Farbe: Fitness (dunkel = fit), Größe: Kontakte."
        }
    }
}

fn pick(t: &PerModel, model: Model) -> &str {
    match model {
        Model::Ba => &t.ba,
        Model::Er => &t.er,
        Model::Fitness => &t.fitness,
    }
}

/// What the chart shows; recomputed only when the network or the metric changes.
#[derive(Default)]
struct Series {
    points: Vec<[f64; 2]>,
    theory: Vec<[f64; 2]>,
    bars: bool,
    log_x: bool,
    log_y: bool,
    x_label: &'static str,
    y_label: &'static str,
}

#[derive(Resource)]
pub struct Panel {
    metric: Metric,
    level: Level,
    texts: HashMap<String, MetricText>,
    key: (usize, usize, usize),
    series: Series,
    facts: Vec<(&'static str, String)>,
    /// Actual width on screen, so the camera can leave room for it.
    pub width: f32,
}

impl Default for Panel {
    fn default() -> Self {
        Panel {
            metric: Metric::Degree,
            level: Level::Everyday,
            texts: explain::texts(),
            key: (usize::MAX, 0, 0),
            series: Series::default(),
            facts: Vec::new(),
            width: WIDTH,
        }
    }
}

fn log10(points: impl IntoIterator<Item = (f64, f64)>) -> Vec<[f64; 2]> {
    points
        .into_iter()
        .filter(|&(x, y)| x > 0.0 && y > 0.0)
        .map(|(x, y)| [x.log10(), y.log10()])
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

fn mean(v: &[f64]) -> f64 {
    v.iter().sum::<f64>() / v.len().max(1) as f64
}

/// Per-degree means; isolated nodes (k = 0) cannot sit on a log axis.
fn by_degree_log(g: &Graph, values: &[f64]) -> Vec<[f64; 2]> {
    metrics::mean_by_degree(g, values)
        .into_iter()
        .filter(|&(k, _)| k > 0.0)
        .map(|(k, y)| [k.log10(), y])
        .collect()
}

fn compute(metric: Metric, g: &Graph, model: Model, m: usize) -> Series {
    let degrees: Vec<f64> = g.degrees().into_iter().map(|k| k as f64).collect();
    let k_max = degrees.iter().copied().fold(0.0, f64::max);
    match metric {
        Metric::Degree => {
            let theory: Vec<(f64, f64)> = match model {
                Model::Ba => {
                    let m = m as f64;
                    (m as usize..=k_max as usize)
                        .map(|k| (k as f64, m * (m + 1.0) / (k as f64 * (k as f64 + 1.0))))
                        .collect()
                }
                Model::Er => (1..=k_max as usize + 2)
                    .map(|k| (k as f64, stats::poisson_ccdf(mean(&degrees), k)))
                    .collect(),
                // no closed form worth drawing: γ ≈ 2.255 with a logarithmic correction
                Model::Fitness => Vec::new(),
            };
            Series {
                points: log10(metrics::ccdf(&degrees)),
                theory: log10(theory),
                log_x: true,
                log_y: true,
                x_label: "Grad k",
                y_label: "Anteil mit Grad ≥ k",
                ..Default::default()
            }
        }
        Metric::Distance => {
            let counts = metrics::distance_counts(g);
            Series {
                points: shares(&counts),
                bars: true,
                x_label: "Distanz (Schritte)",
                y_label: "Anteil der Paare",
                ..Default::default()
            }
        }
        Metric::Clustering => {
            let c = metrics::local_clustering(g);
            Series {
                points: by_degree_log(g, &c),
                log_x: true,
                x_label: "Grad k",
                y_label: "Mittleres Clustering",
                ..Default::default()
            }
        }
        Metric::Betweenness => {
            let b = metrics::betweenness(g);
            Series {
                points: log10(metrics::ccdf(&b)),
                log_x: true,
                log_y: true,
                x_label: "Betweenness",
                y_label: "Anteil mit Wert ≥ x",
                ..Default::default()
            }
        }
        Metric::Core => {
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
        Metric::Neighbour => {
            let knn = metrics::neighbour_degree(g);
            Series {
                points: by_degree_log(g, &knn),
                log_x: true,
                x_label: "Eigener Grad k",
                y_label: "Grad der Nachbarn",
                ..Default::default()
            }
        }
    }
}

/// Axis labels for log10 axes: show the real value.
fn real_value(mark: GridMark, _: &RangeInclusive<f64>) -> String {
    let v = 10f64.powf(mark.value);
    if v >= 1.0 {
        format!("{v:.0}")
    } else {
        format!("{v:.0e}")
    }
}

pub fn show_panel(
    mut ctx: EguiContexts,
    state: Res<ActiveState<NetState>>,
    mut panel: ResMut<Panel>,
) {
    let Ok(ctx) = ctx.ctx_mut() else {
        return;
    };
    let model = {
        let s = state.0.lock().expect("state lock");
        let key = (s.graph.n_nodes(), s.graph.n_edges(), panel.metric as usize);
        if key != panel.key {
            panel.series = compute(panel.metric, &s.graph, s.params.model, s.params.m);
            panel.facts = explain::facts(panel.metric.id(), &s);
            panel.key = key;
        }
        s.params.model
    };
    let response = egui::SidePanel::right("distribution")
        .resizable(false)
        .exact_width(WIDTH)
        .show(ctx, |ui| {
            // small screens: the explanation may not fit
            egui::ScrollArea::vertical().show(ui, |ui| {
                let chosen = model_switch(ui, model);
                if chosen != model {
                    // same size and seed, other rule; the schedule keeps stepping the new state
                    let mut s = state.0.lock().expect("state lock");
                    let params = NetParams {
                        model: chosen,
                        ..s.params.clone()
                    };
                    *s = NetState::new(params);
                    panel.key.0 = usize::MAX;
                }
                ui.separator();
                ui.horizontal(|ui| {
                    ui.label("Tiefe:");
                    for l in Level::ALL {
                        ui.selectable_value(&mut panel.level, l, l.label());
                    }
                });
                metric_menu(ui, &mut panel);
                let p = &*panel;
                let t = &p.texts[p.metric.id()];
                let f = |text: &str| fill(text, &p.facts);
                match p.level {
                    Level::Everyday => {
                        let e = &t.everyday;
                        ui.add_space(6.0);
                        ui.label(egui::RichText::new(f(&e.headline)).size(17.0).strong());
                        if let Some(v) = e.bar.as_ref().and_then(|b| fact_value(&p.facts, b)) {
                            ui.add(egui::ProgressBar::new((v / 100.0) as f32).fill(BLUE));
                        }
                        ui.add_space(6.0);
                        ui.label(f(pick(&e.text, chosen)));
                    }
                    Level::Understand => {
                        let u = &t.understand;
                        plot(ui, &p.series);
                        ui.label(egui::RichText::new(f(&u.summary)).strong());
                        ui.label(format!("Misst: {}", u.measures));
                        ui.label(format!("Bild: {} {}", u.reading, f(pick(&u.text, chosen))));
                    }
                    Level::Maths => {
                        plot(ui, &p.series);
                        ui.label(f(pick(&t.maths.text, chosen)));
                        ui.add_space(4.0);
                        if ui.link("Herleitung und große Läufe im Report").clicked() {
                            let link = match (chosen, &t.maths.fitness_link) {
                                (Model::Fitness, Some(l)) => l,
                                _ => &t.maths.link,
                            };
                            open_tab(link);
                        }
                    }
                }
            });
        });
    panel.width = response.response.rect.width();
}

fn model_switch(ui: &mut egui::Ui, model: Model) -> Model {
    let mut chosen = model;
    ui.horizontal(|ui| {
        ui.label("Modell:");
        for m in [Model::Ba, Model::Er, Model::Fitness] {
            ui.selectable_value(&mut chosen, m, model_label(m));
        }
    });
    ui.label(model_rule(chosen));
    chosen
}

/// Everyday asks a plain question, the other levels name the metric.
fn metric_menu(ui: &mut egui::Ui, panel: &mut Panel) {
    let name = |m: Metric| {
        let t = &panel.texts[m.id()];
        match panel.level {
            Level::Everyday => t.everyday.question.clone(),
            _ => t.understand.label.clone(),
        }
    };
    let mut metric = panel.metric;
    egui::ComboBox::from_id_salt("metric")
        .selected_text(name(metric))
        .width(WIDTH - 20.0)
        .show_ui(ui, |ui| {
            for m in Metric::ALL {
                ui.selectable_value(&mut metric, m, name(m));
            }
        });
    panel.metric = metric;
}

/// Opens a page relative to the web app in a new tab (egui's own opener rejects relative URLs).
fn open_tab(url: &str) {
    if let Some(w) = web_sys::window() {
        let _ = w.open_with_url_and_target_and_features(url, "_blank", "noopener");
    }
}

/// A formatted fact ("12,5") as a number.
fn fact_value(facts: &[(&str, String)], name: &str) -> Option<f64> {
    let (_, v) = facts.iter().find(|(k, _)| *k == name)?;
    v.replace(',', ".").parse().ok()
}

fn plot(ui: &mut egui::Ui, s: &Series) {
    let mut plot = Plot::new("plot")
        .height(230.0)
        .allow_drag(false)
        .allow_zoom(false)
        .allow_scroll(false)
        .show_x(false)
        .show_y(false)
        .x_axis_label(s.x_label)
        .y_axis_label(s.y_label);
    if s.log_x {
        plot = plot.x_axis_formatter(real_value);
    }
    if s.log_y {
        plot = plot.y_axis_formatter(real_value);
    }
    if !s.theory.is_empty() {
        plot = plot.legend(Legend::default());
    }
    plot.show(ui, |p| {
        if s.bars {
            let bars = s
                .points
                .iter()
                .map(|&[x, y]| Bar::new(x, y).width(0.7).fill(BLUE))
                .collect();
            p.bar_chart(BarChart::new("Simulation", bars).color(BLUE));
        } else {
            p.points(
                Points::new("Simulation", s.points.clone())
                    .radius(2.5_f32)
                    .color(BLUE),
            );
        }
        if !s.theory.is_empty() {
            p.line(
                Line::new("Theorie", s.theory.clone())
                    .color(ORANGE)
                    .width(2.0_f32),
            );
        }
    });
}
