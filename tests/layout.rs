use network_success_sim::layout::Layout;
use network_success_sim::net::{NetParams, run};

fn net(n: usize) -> network_success_sim::graph::Graph {
    run(&NetParams::ba(n, 2, 9)).graph
}

#[test]
fn layout_tracks_growing_graph() {
    let mut l = Layout::new(400.0, 400.0, 1);
    l.sync(&net(50));
    assert_eq!(l.pos.len(), 50);
    l.sync(&net(80));
    assert_eq!(l.pos.len(), 80);
}

#[test]
fn layout_resets_when_graph_shrinks() {
    let mut l = Layout::new(400.0, 400.0, 1);
    l.sync(&net(80));
    l.sync(&net(10));
    assert_eq!(l.pos.len(), 10);
}

fn max_move(l: &mut Layout, g: &network_success_sim::graph::Graph) -> f32 {
    let before = l.pos.clone();
    l.relax(g);
    before
        .iter()
        .zip(&l.pos)
        .map(|(a, b)| ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2)).sqrt())
        .fold(0.0, f32::max)
}

#[test]
fn relax_comes_to_rest_without_growth() {
    // nodes must stand still once the graph stops changing, or the view flickers
    for n in [3, 400] {
        let g = net(n);
        let mut l = Layout::new(600.0, 600.0, 1);
        l.sync(&g);
        for _ in 0..1000 {
            l.relax(&g);
        }
        assert!(max_move(&mut l, &g) < 0.05, "n={n} still moving");
    }
}

#[test]
fn new_nodes_wake_the_layout() {
    let mut l = Layout::new(600.0, 600.0, 1);
    let small = net(50);
    l.sync(&small);
    for _ in 0..1000 {
        l.relax(&small);
    }
    let grown = net(80);
    l.sync(&grown);
    assert!(max_move(&mut l, &grown) > 1.0);
}

#[test]
fn relax_keeps_nodes_inside_bounds() {
    let g = net(200);
    let mut l = Layout::new(400.0, 300.0, 1);
    l.sync(&g);
    for _ in 0..200 {
        l.relax(&g);
    }
    assert!(
        l.pos
            .iter()
            .all(|p| (0.0..=400.0).contains(&p[0]) && (0.0..=300.0).contains(&p[1]))
    );
}

#[test]
fn relax_pulls_neighbors_closer_than_strangers() {
    let g = net(200);
    let mut l = Layout::new(400.0, 400.0, 1);
    l.sync(&g);
    for _ in 0..300 {
        l.relax(&g);
    }
    let dist = |a: u32, b: u32| {
        let (p, q) = (l.pos[a as usize], l.pos[b as usize]);
        ((p[0] - q[0]).powi(2) + (p[1] - q[1]).powi(2)).sqrt()
    };
    let n = g.n_nodes() as u32;
    let (mut nb, mut nb_n, mut all, mut all_n) = (0.0, 0, 0.0, 0);
    for u in 0..n {
        for &v in g.neighbors(u) {
            nb += dist(u, v);
            nb_n += 1;
        }
        for v in (u + 1..n).step_by(7) {
            all += dist(u, v);
            all_n += 1;
        }
    }
    assert!(nb / (nb_n as f32) < 0.6 * all / (all_n as f32));
}

#[test]
fn new_edges_wake_the_layout() {
    // the random network keeps its nodes and only gains edges
    use network_success_sim::graph::Graph;
    let mut g = Graph::default();
    for _ in 0..30 {
        g.add_node();
    }
    let mut l = Layout::new(600.0, 600.0, 1);
    l.sync(&g);
    for _ in 0..1000 {
        l.relax(&g);
    }
    g.add_edge(0, 1);
    l.sync(&g);
    assert!(max_move(&mut l, &g) > 1.0);
}

#[test]
fn isolated_nodes_spread_over_the_area() {
    use network_success_sim::graph::Graph;
    let mut g = Graph::default();
    for _ in 0..100 {
        g.add_node();
    }
    let mut l = Layout::new(600.0, 600.0, 1);
    l.sync(&g);
    let xs: Vec<f32> = l.pos.iter().map(|p| p[0]).collect();
    let span =
        xs.iter().cloned().fold(f32::MIN, f32::max) - xs.iter().cloned().fold(f32::MAX, f32::min);
    assert!(span > 300.0, "span = {span}");
}
