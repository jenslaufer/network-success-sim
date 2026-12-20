# network-success-sim

Barabási's network findings as agent-based simulation (krABMaga), watched in a Vue web app. Overview: [README.md](README.md).

## Commands

- `make test` – Rust tests (Docker). `make sim` – headless runs → `data/ba/`. `make report` – Quarto/R on the host; renders German and English, copies HTML to `web/reports/` and `web/reports/en/` (served with the web app).
- `make web` – wasm core (`webcore/`, Docker) + UI tests, build, prerender and site check (`ui/`, Node on the host) → `web/`. `make up` – nginx on 127.0.0.1:8788 + Cloudflare quick tunnel; `make url` – phone address; `make down`.
- `make film` – after `make voice` and `make web`: MP4s in `film/` (Docker, Playwright + ffmpeg, real time, ~5 min per language).

## Rules

- Rust runs only in Docker (`compose.yaml`, service `rust`, profile `dev`). Never install rustup on the host. Why: Jens's decision, 2026-12-07.
- Findings come from headless runs + CSV + R. The web app is for watching, never for measuring.
- Tests first. No commits without Jens's go.
- Publish only via `make publish` (clean `main` → `Solytics/network-success-sim-site` → https://network.solytics.de). Only `web/` is public. Why: `docs/redesign/design-variant-2.html` loads Google Fonts and a CDN and must never be published.

## Quirks

- Host has no free Docker address pools → fixed subnet 10.89.48.0/24 in `compose.yaml` (web-game uses .47). Do not prune others' networks.
- `compose.yaml` pins `name: network-success-sim`, so worktrees share network, cache volumes and image. Run `make up` only from `~/repos/network-success-sim`: the web service mounts the caller's `web/`.
- The tunnel address changes on every restart, including the automatic one after a reboot (`restart: unless-stopped`); it is public to anyone who has it.
- Two binaries (`src/main.rs`, `src/bin/spread.rs`): `Cargo.toml` sets `default-run`, so `cargo run` without `--bin` keeps starting the BA runner. `make sim` also writes `data/spread/`.
- krABMaga always links plotters → fontconfig; the image installs `libfontconfig1-dev`.
- krABMaga's `preferential_attachment_BA` is a static O(N²) generator. Growth lives in `src/net.rs` (`Arrival` agent, endpoint-list sampling); the same state also grows the ER null model, so the web app switches models by swapping the state.
- `wasm-bindgen-cli` version in `Dockerfile` must equal the `=` pin in `webcore/Cargo.toml`.
- krABMaga compiles for wasm32 only with its `visualization_wasm` feature (pulls Bevy 0.18; never add another Bevy). `webcore/` enables it for that target alone (natively it needs Wayland).
- Debian's binaryen 108 corrupts the wasm; the image pins binaryen 133.
- Texts live in `content/{explain,laws,story,structures}.{de,en}.toml`; change both languages together. A `{name}` must be computed in `facts` (`src/explain.rs`) and appear in both languages; `tests/explain.rs` fails otherwise.
- TeX goes between `$…$` in literal strings (`'''`); placeholders inside TeX stay unfilled. `ui/src/content.test.js` typesets every formula.
- Report code lives in `analysis/R/<report>.R`, read with `knitr::read_chunk`; the `.qmd` files hold prose and empty labelled chunks only. Change German and English prose together; `tests/reports.rs` checks anchors, chunks and app links. Cite with `[@key]` from `analysis/references.bib`; add only references you can verify.
- `content/film.*.toml` repeats report numbers by hand. No test compares them to `data/film/` (git-ignored). Update them after `make sim`.
- Film settings must lie on the grid in `src/film.rs`; `tests/film.rs` checks it. Else the report and the film show runs that do not exist.
- `REALITY_CAPTIONS` in `ui/src/lib/film.js` maps captions to study cards. German and English narration need equal line counts; `film.test.js` checks it.
- Piper and the voices are pinned; `make voice` checks voice sha256. Piper output varies slightly per render, so `durations.json` changes on every run. Do not diff it.
- `make publish` runs `report voice web`, so the film audio ships with the site.
- `make film` needs `make web` and `make voice` first. It records in real time.
- The English report keeps the German section anchors (shared ids); `tests/reports.rs` checks it.
