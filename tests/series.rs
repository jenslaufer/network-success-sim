use network_success_sim::explain::METRICS;
use network_success_sim::net::{NetParams, NetState, run};
use network_success_sim::series::compute;

#[test]
fn ba_degree_has_exact_theory_starting_at_one() {
    let s = run(&NetParams::ba(300, 2, 1));
    let d = compute("degree", &s);
    assert!(d.log_x && d.log_y && !d.bars);
    // P(K >= m) = 1
    assert_eq!(d.theory[0], [2.0, 1.0]);
    assert_eq!(d.points[0][1], 1.0);
}

#[test]
fn er_degree_theory_is_poisson_and_fitness_has_none() {
    let er = compute("degree", &run(&NetParams::er(300, 2, 1)));
    assert!(!er.theory.is_empty());
    assert!(er.theory.iter().all(|&[_, y]| y > 0.0 && y <= 1.0));
    let fit = compute("degree", &run(&NetParams::fitness(300, 2, 1)));
    assert!(fit.theory.is_empty());
}

#[test]
fn bar_charts_are_shares() {
    let s = run(&NetParams::ba(300, 2, 1));
    for id in ["distance", "core"] {
        let d = compute(id, &s);
        assert!(d.bars, "{id}");
        let total: f64 = d.points.iter().map(|p| p[1]).sum();
        assert!((total - 1.0).abs() < 1e-9, "{id}: {total}");
    }
    // BA: every node has core number m
    assert_eq!(compute("core", &s).points, vec![[2.0, 1.0]]);
}

/// Log axes cannot show zeros; raw values stay unlogged for the caller.
#[test]
fn log_axes_get_positive_values_only() {
    for params in [NetParams::ba(300, 2, 1), NetParams::er(300, 2, 1)] {
        let s = run(&params);
        for id in METRICS {
            let d = compute(id, &s);
            for &[x, y] in d.points.iter().chain(&d.theory) {
                assert!(x.is_finite() && y.is_finite(), "{id}");
                assert!(!d.log_x || x > 0.0, "{id}: x = {x}");
                assert!(!d.log_y || y > 0.0, "{id}: y = {y}");
            }
        }
    }
}

#[test]
fn series_survive_an_empty_network() {
    let s = NetState::new(NetParams::er(10, 2, 1));
    for id in METRICS {
        compute(id, &s);
    }
}
