# network-success-sim

Barabási's network findings as agent-based simulation (krABMaga + Bevy). Overview: [README.md](README.md).

## Commands

- `make test` – Rust tests (Docker). `make sim` – headless runs → `data/ba/`. `make report` – Quarto/R on the host; copies HTML to `web/reports/` (served with the web app).
- `make web` – wasm build → `web/pkg/`. `make web2` – JavaScript app (`webcore/` + `ui/`) → `web/v2/`. `make up` – nginx on 127.0.0.1:8788 + Cloudflare quick tunnel; `make url` – phone address; `make down`.

## Rules

- Rust runs only in Docker (`compose.yaml`, service `rust`, profile `dev`). Never install rustup on the host. Why: Jens's decision, 2026-12-07.
- Findings come from headless runs + CSV + R. Bevy is for watching, never for measuring.
- Bevy: use the version krABMaga pins (0.18). Never add a newer Bevy. Why: krABMaga 0.6.2 breaks on others.
- Tests first. No commits without Jens's go.

## Quirks

- Host has no free Docker address pools → fixed subnet 10.89.48.0/24 in `compose.yaml` (web-game uses .47). Do not prune others' networks.
- `compose.yaml` pins `name: network-success-sim`, so worktrees share network, cache volumes and image. Run `make up` only from `~/repos/network-success-sim`: the web service mounts the caller's `web/`.
- The tunnel address changes on every restart, including the automatic one after a reboot (`restart: unless-stopped`); it is public to anyone who has it.
- krABMaga always links plotters → fontconfig; the image installs `libfontconfig1-dev`.
- krABMaga's `preferential_attachment_BA` is a static O(N²) generator. Growth lives in `src/net.rs` (`Arrival` agent, endpoint-list sampling); the same state also grows the ER null model, so the web app switches models by swapping the state.
- `wasm-bindgen-cli` version in `Dockerfile` must equal `wasm-bindgen` in `Cargo.lock` and the `=` pin in `webcore/Cargo.toml`.
- krABMaga compiles for wasm32 only with its `visualization_wasm` feature; `webcore/` enables it for that target alone (natively it needs Wayland).
- Profile `wasm` keeps `target_features` (`strip = "debuginfo"`): wasm-bindgen and wasm-opt need it. Debian's binaryen 108 corrupts the output; the image pins binaryen 133.
- Panel texts live in `content/explain.toml`. A `{name}` there must be computed in `facts` (`src/explain.rs`); `tests/explain.rs` fails otherwise.
- krABMaga's egui side panel is fixed (~275 px); `fit_camera` in `src/bin/viz/main.rs` keeps the network round beside it.
