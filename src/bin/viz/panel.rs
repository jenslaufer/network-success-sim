//! Right-hand panel: one network metric, explained at three depths (texts: content/explain.toml).

use bevy::prelude::*;
use bevy_egui::{EguiContexts, egui};
use egui_plot::{Bar, BarChart, GridMark, Legend, Line, Plot, Points};
use krabmaga::visualization::wrappers::ActiveState;
use network_success_sim::explain::{self, MetricText, PerModel, fill};
use network_success_sim::net::{Model, NetParams, NetState};
use network_success_sim::series::{self, Series};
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

/// egui_plot has no log axes: plot log10 values and label them with the real ones.
fn to_plot(mut s: Series) -> Series {
    let (lx, ly) = (s.log_x, s.log_y);
    for p in s.points.iter_mut().chain(s.theory.iter_mut()) {
        if lx {
            p[0] = p[0].log10();
        }
        if ly {
            p[1] = p[1].log10();
        }
    }
    s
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
            panel.series = to_plot(series::compute(panel.metric.id(), &s));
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
