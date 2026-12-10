//! Web app: watch a Barabási–Albert or random network grow (krABMaga + Bevy, wasm32).
//! For looking only — findings come from headless runs.

mod panel;

use bevy::prelude::*;
use bevy::window::PrimaryWindow;
use bevy_egui::EguiPrimaryContextPass;
use krabmaga::engine::{agent::Agent, schedule::Schedule, state::State};
use krabmaga::visualization::{
    agent_render::AgentRender, asset_handle_factory::AssetHandleFactoryResource,
    simulation_descriptor::SimulationDescriptor, visualization::Visualization,
    visualization_state::VisualizationState, wrappers::ActiveState,
};
use network_success_sim::layout::Layout;
use network_success_sim::net::{Model, NetParams, NetState};

const SIZE: f32 = 600.0;
const PARAMS: NetParams = NetParams::ba(400, 2, 1);

/// Nodes are not agents here, so krABMaga's sprite rendering stays unused.
#[derive(Clone, Resource)]
struct VisState;

impl VisualizationState<NetState> for VisState {
    fn on_init(
        &self,
        _: &mut Commands,
        _: &mut AssetHandleFactoryResource,
        _: &mut NetState,
        _: &mut Schedule,
        _: &mut SimulationDescriptor,
    ) {
    }
    fn get_agent_render(&self, _: &Box<dyn Agent>, _: &NetState) -> Option<Box<dyn AgentRender>> {
        None
    }
    fn get_agent(&self, _: &dyn AgentRender, _: &Box<&dyn State>) -> Option<Box<dyn Agent>> {
        None
    }
}

#[derive(Resource, Deref, DerefMut)]
struct NetLayout(Layout);

/// Edges thin and grey; node size grows with degree, so hubs stand out.
/// Shade: fitness in the fitness model, degree otherwise.
fn draw_network(
    state: Res<ActiveState<NetState>>,
    mut layout: ResMut<NetLayout>,
    mut gizmos: Gizmos,
) {
    let s = state.0.lock().expect("state lock");
    let g = &s.graph;
    layout.sync(g);
    for _ in 0..3 {
        layout.relax(g);
    }
    let p = |u: u32| Vec2::from(layout.pos[u as usize]);
    for u in 0..g.n_nodes() as u32 {
        for &v in g.neighbors(u).iter().filter(|&&v| v > u) {
            gizmos.line_2d(p(u), p(v), Color::srgba(0.5, 0.5, 0.5, 0.35));
        }
    }
    let k_max = g.degrees().into_iter().max().unwrap_or(1).max(2) as f32;
    let by_fitness = s.params.model == Model::Fitness;
    for u in 0..g.n_nodes() as u32 {
        let k = g.degree(u) as f32;
        let t = if by_fitness {
            s.fitness[u as usize] as f32
        } else {
            k.ln() / k_max.ln()
        };
        // sequential blue: #84b9f3 (small / unfit) -> #0e3d7e (hub / fit)
        let light = Color::srgb_u8(0x84, 0xb9, 0xf3);
        let dark = Color::srgb_u8(0x0e, 0x3d, 0x7e);
        let color = light.mix(&dark, t.clamp(0.0, 1.0));
        gizmos.circle_2d(p(u), 2.0 + 1.5 * k.sqrt(), color);
    }
}

/// Width of krABMaga's fixed egui side panel in logical pixels.
const PANEL_PX: f32 = 275.0;

/// krABMaga stretches x and y separately; keep circles round and centre the network
/// between the two panels instead. Runs every frame, after krABMaga's camera system.
fn fit_camera(
    window: Query<&Window, With<PrimaryWindow>>,
    mut camera: Query<&mut Transform, With<Camera2d>>,
    right: Res<panel::Panel>,
) {
    let (Ok(w), Ok(mut t)) = (window.single(), camera.single_mut()) else {
        return;
    };
    let free_w = (w.width() - PANEL_PX - right.width).max(1.0);
    let s = (SIZE / free_w).max(SIZE / w.height());
    t.scale = Vec3::new(s, s, 1.0);
    t.translation.x = -PANEL_PX * s - (free_w * s - SIZE) / 2.0;
    t.translation.y = -(w.height() * s - SIZE) / 2.0;
}

fn main() {
    let mut app = Visualization::default()
        .with_simulation_dimensions(SIZE, SIZE)
        .with_background_color(Color::WHITE)
        .with_name("Netzwerk-Wachstum: BA, Zufallsnetz, Fitness")
        .setup::<VisState, NetState>(VisState, NetState::new(PARAMS));

    // The primary window exists but its canvas is not created yet: let it fill the page.
    let world = app.world_mut();
    let mut q = world.query_filtered::<&mut Window, With<PrimaryWindow>>();
    if let Ok(mut w) = q.single_mut(world) {
        w.fit_canvas_to_parent = true;
        w.title = "Netzwerk-Wachstum".into();
    }

    app.insert_resource(NetLayout(Layout::new(SIZE, SIZE, 1)))
        .init_resource::<panel::Panel>()
        .add_systems(Update, draw_network)
        .add_systems(EguiPrimaryContextPass, panel::show_panel)
        .add_systems(PostUpdate, fit_camera)
        .run();
}
