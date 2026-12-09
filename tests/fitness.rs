use network_success_sim::net::{NetParams, run};
use std::collections::HashSet;

#[test]
fn fitness_grows_like_ba_in_size() {
    let (n, m) = (2_000, 3);
    let s = run(&NetParams::fitness(n, m, 1));
    assert_eq!(s.graph.n_nodes(), n);
    assert_eq!(s.graph.n_edges(), NetParams::ba(n, m, 1).edges());
    for u in 0..n as u32 {
        let nb = s.graph.neighbors(u);
        assert!(!nb.contains(&u));
        assert_eq!(nb.iter().collect::<HashSet<_>>().len(), nb.len());
    }
}

#[test]
fn fitness_is_uniform_in_unit_interval_and_seeded() {
    let a = run(&NetParams::fitness(5_000, 2, 3));
    assert_eq!(a.fitness.len(), 5_000);
    assert!(a.fitness.iter().all(|&f| (0.0..1.0).contains(&f)));
    let mean = a.fitness.iter().sum::<f64>() / 5_000.0;
    assert!((mean - 0.5).abs() < 0.02, "mean fitness {mean}");
    assert_eq!(a.fitness, run(&NetParams::fitness(5_000, 2, 3)).fitness);
}

#[test]
fn ba_and_er_nodes_all_have_fitness_one() {
    assert!(
        run(&NetParams::ba(300, 2, 1))
            .fitness
            .iter()
            .all(|&f| f == 1.0)
    );
    assert!(
        run(&NetParams::er(300, 2, 1))
            .fitness
            .iter()
            .all(|&f| f == 1.0)
    );
}

#[test]
fn fitter_nodes_grow_faster_within_a_cohort() {
    // k_i(t) = m (t / t_i)^(eta_i / C): same birth window, high fitness ends far bigger
    let n = 20_000;
    let s = run(&NetParams::fitness(n, 3, 5));
    let d = s.graph.degrees();
    let cohort = n / 10..n / 5;
    let mean = |pick: &dyn Fn(f64) -> bool| {
        let v: Vec<f64> = cohort
            .clone()
            .filter(|&i| pick(s.fitness[i]))
            .map(|i| d[i] as f64)
            .collect();
        v.iter().sum::<f64>() / v.len() as f64
    };
    let (fit, unfit) = (mean(&|f| f > 0.8), mean(&|f| f < 0.2));
    assert!(fit > 2.0 * unfit, "fit {fit} vs unfit {unfit}");
}

#[test]
fn hubs_are_fit_not_just_old() {
    // fit-get-rich: the biggest hubs have high fitness, whatever their age
    let s = run(&NetParams::fitness(20_000, 3, 6));
    let mut by_degree: Vec<usize> = (0..20_000).collect();
    by_degree.sort_by_key(|&i| std::cmp::Reverse(s.graph.degree(i as u32)));
    let top: f64 = by_degree[..10].iter().map(|&i| s.fitness[i]).sum::<f64>() / 10.0;
    assert!(top > 0.8, "mean fitness of top hubs {top}");
}
