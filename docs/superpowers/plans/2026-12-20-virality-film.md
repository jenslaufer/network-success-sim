# Virality film Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 4–5 minute film about virality at `/de/film/` and `/en/film/`. Its scenes run the spreading model live, it has a Piper voice-over and reality cards from verified studies, and `make film` records it to MP4.

**Architecture:**
- **Rust** (`src/spread.rs`) gains three things:
  - adoption parents;
  - a single-dot start;
  - structural virality.
- **Runs and report:** a headless binary `src/bin/film.rs` writes `data/film/runs.csv`, and `analysis/spread.qmd` gets three sections that fix the scene settings.
- **Content:** scenes live in `content/film.{de,en}.toml` and are read by `src/film.rs`. `webcore` exposes them, plus the parents and a batch reach call.
- **UI:** a fifth route mode `film` with a prerendered transcript, and a Vue player on a 16:9 stage.
- **Voice and recording:**
  - Piper in its own Docker image renders `web/film/audio/`;
  - a Playwright image records the MP4, and ffmpeg lays the audio under it.

**Tech Stack:** Rust 1.100 (Docker), krABMaga, wasm-bindgen, Vue 3, Vite, Tailwind, d3-force, Observable Plot, R/Quarto, Piper 1.9.2, Playwright, ffmpeg.

**Spec:** `docs/superpowers/specs/2026-12-20-virality-film-design.md`

## Global Constraints

- Rust runs only in Docker (`make test`, `make sim`, `make web`). R/Quarto and Node run on the host.
- Tests first. No commit without Jens's go for the plan; commits within the plan are fine after it. No push, PR merge or `make publish` without Jens's go.
- Every number in a model scene comes from `data/film/runs.csv` via the report, never from the app.
- German and English change together: `content/film.{de,en}.toml`, `analysis/spread.qmd` and `analysis/en/spread.qmd`.
- Same four networks and net seed as the spreading page (`src/structures.rs`, N = 625). The film uses `net_seed = 1` only.
- Single-dot start (`SeedMode::Dot`) only at θ = 1; θ ≥ 2 keeps `SeedMode::Neighbourhood`.
- No new npm runtime dependency. Playwright and Piper live only in their Docker images.
- Piper 1.9.2. German voice `de_DE-thorsten-high` (CC0). The English voice is chosen in Task 7; its licence must allow publishing and goes in the README.
- Each reality number is verified in the paper or its abstract, and each DOI is resolved at doi.org before it enters `analysis/references.bib`. An unverifiable number is dropped.
- The tone is plain and exact. Every scene ends with one insight sentence. Captions say "im Modell" / "in the model" or name where a reality number was measured.
- `check-site.mjs` passes: no third-party loads, legal links present.

## Review Focus

1. **Audio blocked or missing** (no click yet, an audio file 404s, or the player is muted): the film still runs on the same timings, and captions are shown. A test goes in Task 8 (`timeline` uses `durations.json`, never `audio.duration`).
2. **Tab hidden or the window resized mid-scene:** the stage rescales, and the scene resumes where it was, not from 0. A test goes in Task 8 (`sceneAt(timeline, t)` for t inside, on and past boundaries).
3. **A scene setting not present in the runs** (a typo in TOML, or a changed sweep): the build fails rather than showing a number the report never measured. A test goes in Task 5.
4. **Different languages drift** (a scene in DE but not EN, or a different setting): a test fails. That test goes in Task 5.
5. **Back or skip during audio playback:** the old audio stops, and the new scene's audio starts at its beginning; there are no two voices at once. A test goes in Task 9 (the player's `seek` stops the current audio element).

---

### Task 1: Model – parents, single-dot start, structural virality

**Files:**
- Modify: `src/spread.rs`
- Test: `tests/spread.rs`

**Interfaces:**
- Produces:
  - `Spread.parent: Vec<Option<u32>>` holds the teller whose success completed adoption (the θ-th distinct teller); seeds are `None`.
  - `pub enum SeedMode { Neighbourhood, Dot }` with `SeedMode::parse(&str) -> Option<SeedMode>` (`"neighbourhood"`, `"dot"`).
  - `pub fn start_set(g: &Graph, dot: u32, mode: SeedMode, seed: u64) -> Vec<u32>`: `Dot` → `vec![dot]`; `Neighbourhood` → `seed_set(g, dot, seed)`.
  - `pub fn structural_virality(s: &Spread) -> Option<f64>`: the mean shortest-path distance over all pairs of adopters in the parent tree. It returns `None` unless exactly one dot has round 0, or if fewer than 2 dots adopted.

- [ ] **Step 1: Write failing tests**
  - `parents_form_a_tree`: on `star()`, a cascade from `[0]` with p = 1, θ = 1, d = 1. `parent[0] == None` and `parent[l] == Some(0)` for every leaf.
  - `star_virality`: the same run gives a virality of 100/55 (10 leaves + centre: (10·1 + 45·2)/55 = 100/55 ≈ 1.818; assert `(v - 100.0/55.0).abs() < 1e-9`).
  - `path_virality`: a path of 10 dots (`0–1–…–9`), started from `[0]`, p = 1, θ = 1, d = 1. Assert `(v - 11.0/3.0).abs() < 1e-9`.
  - `virality_needs_one_root`: a cascade from `seed_set` with neighbours yields `None`.
  - `dot_mode_is_one_seed`: `start_set(&g, 5, SeedMode::Dot, 1) == vec![5]`; `Neighbourhood` equals `seed_set(&g, 5, 1)`.
  - `parent_is_theta_th_teller`: on a small graph where dot 3 has neighbours 0, 1 and 2, all seeds, with θ = 2 and p = 1: `parent[3]` is one of 0, 1, 2 and not `None`.
- [ ] **Step 2:** `make test`, expect FAIL (unknown items).
- [ ] **Step 3: Implement in `src/spread.rs`.**
  - Record the parent at the moment `heard.len() >= theta`.
  - `structural_virality`: build children lists from `parent`, compute subtree sizes by one DFS from the root, then sum over tree edges `size·(n − size)` ÷ (n·(n−1)/2).
  - Do not change `cascade`'s random stream. Existing tests and `data/spread/` stay identical.
- [ ] **Step 4:** `make test`, expect PASS, including all existing `tests/spread.rs` tests.
- [ ] **Step 5: Commit** "Spreading: adoption parents, single-dot start, structural virality".

### Task 2: Headless film runs

**Files:**
- Create: `src/bin/film.rs`
- Modify: `Makefile` (`sim` target runs `cargo run -q --release --bin film` after `--bin spread`), `.gitignore` if `data/` rules need it
- Test: `tests/spread.rs` (determinism of one row)

**Interfaces:**
- Consumes: Task 1.
- Produces: `data/film/runs.csv` with columns
  `kind,role,p,theta,d,mode,run,seed,dot,seeds,reach,adopters,virality`
  - `virality` is empty when `None`.
  - Grid:
    - every kind in `KINDS`, `net_seed = 1`, roles `hub, edge, random`;
    - `p ∈ {0.01, 0.02, 0.03, 0.05, 0.07, 0.1, 0.12, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.7, 1.0}`, `d ∈ {1, 3}`;
    - θ = 1 with `mode = dot`, plus θ ∈ {2, 3} with `mode = neighbourhood`;
    - `run ∈ 0..200`.
  - Seed formula as in `src/bin/spread.rs`: `seed = 1 * 1_000_003 + run`. The dot comes from `role_dot(&g, role, seed)`.

- [ ] **Step 1: Write the failing test.** `film_row_is_reproducible`: calling `role_dot`, `start_set` and `cascade` with the scale-free kind, hub, p = 0.1, θ = 1, d = 1, dot mode and run 7 twice yields the same `reach` and `structural_virality`. It guards the "film shows the report's run" promise.
- [ ] **Step 2:** Run `make test`. Expected: PASS, because the test needs only Task 1. Then write `src/bin/film.rs` and run `make sim`.
- [ ] **Step 3:** Check that `data/film/runs.csv` has 4 kinds · 3 roles · 15 p · 2 d · 3 θ-settings · 200 runs = 216 000 rows (the hierarchical kind included).
- [ ] **Step 4: Commit** "Film runs: single-dot sweep with structural virality" (code only; `data/` follows the repo's existing convention for CSVs; check `git status` and follow what `data/spread/` does).

### Task 3: Report sections – tipping point, luck, broadcast or chain

**Files:**
- Modify: `analysis/R/spread.R` (new chunks `film-setup`, `fig-tipping`, `fig-luck`, `fig-virality`, `tbl-film`), `analysis/spread.qmd`, `analysis/en/spread.qmd`, `tests/reports.rs` if it lists anchors

**Interfaces:**
- Consumes: `data/film/runs.csv`.
- Produces: three report sections with anchors `#kipppunkt`/`#tipping-point`, `#glueck`/`#luck` and `#sender-oder-kette`/`#broadcast-or-chain`, with inline-R numbers.
  - **Tipping point:** mean reach against p (θ = 1, dot, random role, d = 1) per kind. Is there a p where reach jumps? State the p range of the steepest rise per kind, or state that none is sharp.
  - **Luck:** for 2–3 settings near each kind's steepest rise, the distribution of reach over the 200 runs (share of runs under 5 %, share over 50 %).
  - **Broadcast or chain:** virality against reach, hub against edge, at similar reach. Is the hub's tree flatter? State the medians.

- [ ] **Step 1:** Extend `tests/reports.rs` with the new anchors and chunk labels for both languages (copy the existing pattern). `make test` → FAIL.
- [ ] **Step 2:** Write the chunks and the prose (DE and EN). Every number comes from inline R. A typed qualitative claim sits behind `stopifnot`, so a data change fails the render.
- [ ] **Step 3:** `make test` → PASS; `make report` renders without error.
- [ ] **Step 4: Commit** "Report: tipping point, luck, broadcast or chain".

### Task 4: Checkpoint – which scenes hold? (stop for Jens)

- [ ] Write `docs/superpowers/specs/2026-12-20-virality-film-findings.md`. For each of scenes 1–7 from the spec, give:
  - the setting chosen from the runs (kind, role, p, θ, d, mode, run);
  - the number it shows;
  - one sentence saying whether the effect holds. Mark a scene "keep", "reframe" (with the new insight) or "cut".
- [ ] Stop and show Jens the findings. Continue only on his go. His answers update the spec's scene list (commit "Film: scene list from the runs").

### Task 5: Film content and its checks

**Files:**
- Create: `content/film.de.toml`, `content/film.en.toml`, `src/film.rs`, `tests/film.rs`
- Modify: `src/lib.rs` (`pub mod film;`)

**Interfaces:**
- Produces: `film::texts(lang) -> Film`, where
  - `Film { title, lead, play, mute, unmute, replay, scenes: Vec<Scene>, closing_links: Vec<Link> }`;
  - `Scene { id, title, narration: Vec<String>, insight, model: Option<ModelSetting>, panels: Option<Vec<ModelSetting>>, luck: Option<LuckSetting>, reality: Option<Reality> }`;
  - `ModelSetting { kind, role, p, theta, d, mode, run }`;
  - `LuckSetting { kind, role, p, d, runs: u32 }`;
  - `Reality { figure: String, label: String, source: String, doi: String, url: String }`.
- Each `narration` entry is one caption and one spoken sentence group. The voice reads `narration` joined, then `insight`.

- [ ] **Step 1: Write failing tests in `tests/film.rs`.**
  - `same_scenes_both_languages`: same ids in the same order, and equal `model`, `panels`, `luck` and `reality.doi`/`figure` per scene.
  - `settings_exist_in_runs`: every `ModelSetting` matches a row of `data/film/runs.csv` (`kind, role, p, theta, d, mode, run`; p compared with 1e-9). Every `LuckSetting` has `runs` ≤ 200 rows in the CSV.
  - `dot_mode_only_at_theta_1`.
  - `every_scene_has_an_insight` (non-empty, at most 140 characters).
  - `reality_dois_are_in_bib`: each `doi` appears in `analysis/references.bib`.
- [ ] **Step 2:** `make test` → FAIL.
- [ ] **Step 3: Write the reality cards first.**
  - For each candidate (Goel et al. 2016; Goel, Watts & Goldstein 2012; Vosoughi et al. 2018; Salganik et al. 2006; Centola 2010), resolve the DOI at doi.org and read the abstract or open full text via the firecrawl skill.
  - Take `figure` (for example "> 90 %") only from that text. Add the bib entry.
  - In a comment above each card, record where in the paper the number stands.
- [ ] **Step 4:** Write both TOML files from the Task 4 findings. Header comment: rounded numbers mirror the report; update both after the runs change. Write `src/film.rs` (include_str! + toml, as `src/spread.rs::texts`).
- [ ] **Step 5:** `make test` → PASS.
- [ ] **Step 6: Commit** "Film: scenes, narration and verified reality cards".

### Task 6: webcore – film API

**Files:**
- Modify: `webcore/src/lib.rs`
- Test: `webcore/tests/spread.rs`

**Interfaces:**
- Produces (wasm):
  - `spread` gains a trailing `mode: &str` argument (`"neighbourhood"` | `"dot"`). Its JSON adds `"parent": [i64]` (-1 = none) and `"virality": f64|null`. The existing UI calls pass `"neighbourhood"`.
  - `spread_reaches(kind, net_seed, role, p, theta, d, mode, runs) -> String`: a JSON array of `runs` reaches, run `r` using `seed = net_seed * 1_000_003 + r` and `role_dot(…, seed)`, exactly as `src/bin/film.rs`.
  - `film_texts(lang) -> String` returns JSON of `film::texts`.

- [ ] **Step 1: Write failing tests.**
  - `reaches_match_film_csv`: `spread_reaches("scale-free", 1, "hub", 0.1, 1, 1, "dot", 200)` equals the reach column of those 200 rows in `data/film/runs.csv`.
  - `spread_dot_mode_has_parents`: `parent.len() == 625`, and exactly one entry has `adopted_at == 0`.
- [ ] **Step 2:** `make test` → FAIL. **Step 3:** Implement. Update the `spread(...)` call in `ui/src/composables/useSpread.js` to pass `'neighbourhood'`. **Step 4:** `make test` → PASS.
- [ ] **Step 5: Commit** "webcore: film texts, parents, batch reaches".

### Task 7: Voice – Piper image and `make voice`

**Files:**
- Create: `voice/Dockerfile` (`python:3.12-slim`, `pip install piper-tts==1.9.2`, `ffmpeg`), `voice/voices.tsv` (`lang, file, url, sha256`), `voice/render.sh`
- Modify: `compose.yaml` (service `voice`, profile `dev`), `Makefile` (`voice` target, and `publish` runs `$(MAKE) report voice web`), `src/bin/film.rs` or a new flag `--narration DIR`, `.gitignore` (`voice/models/`, `film/`)

**Interfaces:**
- Consumes: `film::texts`.
- Produces:
  - `web/film/audio/<lang>/<scene-id>.mp3` (mono, 96 kbit/s);
  - `web/film/audio/durations.json` `{ "<lang>": { "<scene-id>": seconds } }`, measured with ffprobe.

- [ ] **Step 1:** Pick the English voice from `rhasspy/piper-voices`.
  - Read the voice's `MODEL_CARD` and record name and licence in `voice/voices.tsv` and the README.
  - Reject a voice without a licence that allows publishing.
- [ ] **Step 2:** Write the narration export:
  - `cargo run --bin film -- --narration film/narration` writes `<lang>/<scene-id>.txt` (narration joined with spaces, then the insight);
  - add a test in `tests/film.rs` (`narration_export_writes_one_file_per_scene`) using a temp dir.
- [ ] **Step 3:** `voice/render.sh`:
  - download the voices to `voice/models/` if missing;
  - check sha256 and fail on a mismatch;
  - render each txt with `piper -m … --sentence-silence 0.3`;
  - encode to mp3, write `durations.json`.
- [ ] **Step 4:** Run `make voice` and check that the files exist and that the durations add up to 240–330 s per language. If outside, report it, and shorten or lengthen the narration in Task 5's TOML.
- [ ] **Step 5: Commit** "Voice: Piper narration per scene" (code, not the audio; `web/` is generated).

### Task 8: UI logic – route, timeline, transcript

**Files:**
- Modify:
  - `ui/src/lib/route.js` (+ test): mode `film`, path `/<lang>/film/`, in `indexablePaths`;
  - `ui/src/lib/prerender.js` (+ test): a `filmBody` transcript with each scene's title, narration, insight and reality source with DOI link, plus a film link in the header nav;
  - `ui/src/content.js` (+ test): UI strings `film: 'Film'` (DE/EN);
  - `ui/src/components/AppHeader.vue`: `MODES` gains `film`.
- Create: `ui/src/lib/film.js`, `ui/src/lib/film.test.js`

**Interfaces:**
- Produces:
  - `timeline(scenes, durations, pause = 1.2) -> [{ id, start, end }]` in seconds;
  - `sceneAt(timeline, t) -> { index, offset }`; past the end it returns `{ index: last, offset: end }`;
  - `treeLayout(parent, root) -> Map<dot, {x, y}>`: depth on y, leaves spread evenly on x in [0, 1].

- [ ] **Step 1: Write failing tests.**
  - `timeline` sums durations plus pauses, and a missing duration throws (Review Focus 1: durations come only from `durations.json`).
  - `sceneAt` at 0, exactly on a boundary (the next scene starts), and past the end (Review Focus 2).
  - `treeLayout`: on a star, the root is at y = 0 and all leaves at y = 1; on a path, y increases by depth; no x is outside [0, 1].
  - Route: `/de/film/` parses, and `toPath` round-trips.
  - Prerender: every page's header links `/<lang>/film/`; the film page holds every scene title of its language.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** "Film: route, timeline, transcript page".

### Task 9: Player – stage, scenes, audio, controls

**Files:**
- Create:
  - `ui/src/components/FilmView.vue`: a 1920×1080 stage scaled with CSS `transform`, the caption band, controls;
  - `ui/src/components/FilmScene.vue`: renders one scene type (single network, side-by-side panels, luck strip, tree pair, reality card);
  - `ui/src/composables/useFilm.js`: clock, audio, seek;
  - `ui/src/composables/useFilm.test.js`.
- Modify: `ui/src/App.vue` (mode `film`), the spreading page (link "Als Film ansehen" / "Watch as a film" in the spread texts of `content/spread.*.toml` + `src/spread.rs::Texts`).

**Interfaces:**
- Consumes: `film_texts`, `spread`, `spread_reaches` (Task 6), `timeline`, `sceneAt`, `treeLayout` (Task 8), `durations.json` (Task 7), `NetworkView` for network drawing.
- Behaviour:
  - Start screen with "▶" (`film.play`).
  - Clock from `performance.now()`; pauses when the tab is hidden.
  - Keys: Space pause, ← back, → skip, M mute.
  - Controls show on pointer move and hide after 2 s.
  - `?record=1` hides controls, starts without a click and muted, sets `data-film-done="1"` on the stage at the end, and exposes `window.__filmTimeline`.

- [ ] **Step 1: Write the failing tests in `useFilm.test.js`** (mock audio element):
  - `seek(i)` pauses the current audio and starts scene `i` at 0 (Review Focus 5);
  - mute keeps the clock running;
  - a hidden tab pauses the clock.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement the composable, then the components. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Run `make web`, start a local server, and take Playwright screenshots of scenes 1, 5 and 7 at 1920×1080 and 390×844. Check them yourself and save them under `docs/superpowers/screens/film/`.
- [ ] **Step 6: Commit** "Film: player with voice, scenes and controls".

### Task 10: Recording – `make film`

**Files:**
- Create: `film/Dockerfile` (FROM `mcr.microsoft.com/playwright` pinned to a version, plus ffmpeg, plus the same `playwright` npm version installed globally), `ui/scripts/record-film.mjs`, `ui/scripts/serve.mjs` (a static server on `node:http`, no dependency)
- Modify: `compose.yaml` (service `film`, profile `dev`, mounts `web/` read-only and `film/` for output), `Makefile` (`film` target)

**Interfaces:**
- Consumes: built `web/`, `?record=1`, `window.__filmTimeline`, `data-film-done`, `web/film/audio/`.
- Produces: `film/virality.de.mp4` and `film/virality.en.mp4`, 1920×1080, 30 fps.

- [ ] **Step 1:** `record-film.mjs <lang>` serves `web/` on a free port, opens `/<lang>/film/?record=1` with `recordVideo` at 1920×1080, and waits for `data-film-done` (timeout = total + 30 s). It reads the timeline and writes the webm.
- [ ] **Step 2:** Mix the audio: one ffmpeg call places each scene's mp3 at `start` (`adelay`) and joins them with `amix`. Mux it with the video and trim the start-screen lead-in to the first frame of scene 1.
- [ ] **Step 3:** Run `make film`, then check with ffprobe: duration within ±2 s of the timeline total, one video and one audio stream. Send Jens the German MP4.
- [ ] **Step 4: Commit** "make film: record the film to MP4".

### Task 11: Docs and PR

- [ ] README:
  - the film page and the `make voice` and `make film` targets;
  - voice licences;
  - the table rows for `src/film.rs`, `src/bin/film.rs`, `content/film.*.toml`, `voice/` and `film/`.
- [ ] CLAUDE.md quirks, each a short line:
  - `content/film.*.toml` mirrors report numbers by hand;
  - film settings must exist in `data/film/runs.csv` (test);
  - voices are hash-checked, Piper is pinned;
  - `make publish` now also runs `voice`.
- [ ] `make test`, `npm test`, `make web` (check-site) green. Open the PR and run merge-branch. It goes to Jens if triage says `needs-jens`. `make publish` only on his go.
