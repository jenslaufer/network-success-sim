# Spreading an Idea Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new page, "Ausbreitung" / "Spreading". A viewer picks one of the four structures, the contagion strength p, the threshold θ and a seed dot, then watches the idea spread. A headless sweep and an R report measure the same model.

**Architecture:**
- A plain Rust cascade in `src/spread.rs` runs on the graphs from `src/structures.rs`.
- The headless binary `src/bin/spread.rs` writes CSV, and `analysis/R/spread.R` reads it.
- `webcore` exposes the same cascade to the Vue app. The new mode `spreading` reuses NetworkView, adding a per-dot state and a tap event.

**Tech Stack:** Rust (Docker only), wasm-bindgen, Vue 3 + Tailwind + Observable Plot, vitest, R/Quarto.

**Spec:** `docs/superpowers/specs/2026-12-19-spreading-design.md`

## Global Constraints

- Rust runs only in Docker (`make test`, `make sim`, `make web`); never install rustup on the host.
- Tests first; no commit without Jens's go. His approval of this plan covers one commit per task on branch `spreading`; push, PR merge and `make publish` each need their own go.
- The same four networks as the structures page: `structures::build(kind, seed)`, N = 625; the page uses net seed 1.
- p ∈ [0.01, 1.0]; θ ∈ {1, 2, 3}; d (conversation length) ∈ {1, …, 5}. Seed set = chosen dot plus up to 6 of its neighbours (uniform with the run seed; all if degree ≤ 6), for every θ. Reach = share of the dots outside the seed set that adopt.
- Roles: hub = max degree; edge = min coreness, then min degree; random. (No core role: it coincided with hub.) Remaining ties: uniform among the tied dots, using the run seed.
- An adopter is active in the d rounds after its adoption round (seeds adopt in round 0, so they are active in rounds 1..=d). In each active round it tells each non-adopted neighbour; a telling succeeds with probability p. `heard` counts distinct neighbours that succeeded at least once; a dot adopts when `heard ≥ θ`, in the round of the telling. The run stops after the last round in which any dot was active.
- Spec revision 1 (end of the spec) supersedes the original seed rule, roles and tell-once rule.
- The app measures nothing. Page numbers describe this run only.
- Texts go in DE and EN together. References enter `analysis/references.bib` only after their DOI resolves at doi.org.

## Review Focus

- **Tapping on a phone:** A tap on a dot seeds there. A tap on empty canvas changes nothing and throws nothing. Test in Task 6.
- **Switching mid-run:** Changing the structure, p, θ, d or seed while a run animates stops the old run, so no stale frames appear on the new network. Test in Task 5 (`useSpread` restarts cleanly).
- **θ above the seed's reach:** With θ = 3 on an edge dot of the scale-free network, the run ends in round 1 with 0 % reach. The page shows 0 % and does not spin. Test in Task 1 (`cascade` stops) and Task 5.
- **p = 1, θ = 1 on a connected network:** Reach is 100 %. Test in Task 1.
- **Same inputs give the same run** in headless and in wasm. Test in Task 4 (webcore result equals the `cascade` result for the same seeds).

---

### Task 1: Cascade model

**Files:**
- Create: `src/spread.rs`; Modify: `src/lib.rs` (`pub mod spread;`)
- Test: `tests/spread.rs`

**Interfaces:**
- Consumes: `graph::Graph` (`neighbors`, `degree`, `n_nodes`), `metrics::coreness(&Graph) -> Vec<usize>`, `structures::{build, watts_strogatz}`.
- Produces:
  - `pub enum Role { Hub, Core, Edge, Random }` with `Role::parse(&str) -> Option<Role>` (`"hub" | "core" | "edge" | "random"`) and `pub const ROLES: [&str; 4]`
  - `pub fn role_dot(g: &Graph, role: Role, seed: u64) -> u32`
  - `pub fn seed_set(g: &Graph, dot: u32) -> Vec<u32>` (the dot first, then its neighbours)
  - `pub struct Spread { pub adopted_at: Vec<Option<u32>>, pub per_round: Vec<u32> }` (seeds have round 0; `per_round[r]` = new adopters in round r)
  - `pub fn cascade(g: &Graph, seeds: &[u32], p: f64, theta: u32, seed: u64) -> Spread`
  - `pub fn reach(s: &Spread, n_seeds: usize) -> f64` (adopters outside the seeds ÷ (n − n_seeds))

- [ ] **Step 1: Write the failing tests** in `tests/spread.rs`:
  - `full_strength_reaches_everyone`: θ = 1, p = 1, `watts_strogatz(625, 6, 0.05, 1)` (a ring lattice with rewiring stays connected) → `reach == 1.0`.
  - `zero_strength_stays_with_seeds`: p = 0 → `per_round == vec![seeds.len() as u32]` and `reach == 0.0`.
  - `ring_lattice_passes_threshold_two`: `watts_strogatz(100, 6, 0.0, 1)`, θ = 2, p = 1, seed set of dot 0 → `reach == 1.0`.
  - `threshold_above_reach_dies`: a star graph of 1 centre + 10 leaves plus one path of 5 dots hanging off leaf 1; seed = the path's end dot; θ = 2, p = 1 → no adopter beyond the seeds, `per_round.len() == 1`.
  - `each_adopter_tells_once`: star with centre seeded and θ = 1, p = 0.5, seed 7 → the leaves' adoption rounds are all `Some(1)` or `None`; no leaf adopts in round ≥ 2.
  - `same_seed_same_run` / `other_seed_other_run` for p = 0.3, θ = 1 on `build("scale-free", 1)`.
  - `roles_pick_their_dot`: on `build("scale-free", 1)`, `role_dot(Hub)` has the max degree; `role_dot(Core)` has the max coreness; `role_dot(Edge)` has the min coreness and, among those, the min degree; `role_dot(Random, s)` is reproducible by `s`.
  - `seed_set_is_dot_and_neighbours`: `seed_set(g, d)[0] == d` and `len == 1 + g.degree(d)`.

- [ ] **Step 2: Run them to verify they fail.** Run `make test`. Expected: compile error, because `spread` is unresolved.

- [ ] **Step 3: Implement `src/spread.rs`.** Use `StdRng::seed_from_u64(seed)`. Draw one `f64` per telling, in the order adopters (ascending id) × neighbours (adjacency order), so a run is reproducible. Break role ties with `choose` on the sorted tied ids, seeded with the same `seed`.

- [ ] **Step 4: Run `make test`.** Expected: all tests pass, the existing ones included.

- [ ] **Step 5: Commit.** `git add src/spread.rs src/lib.rs tests/spread.rs && git commit -m "Spread: independent cascade with threshold"`

### Task 2: Headless sweep

**Files:**
- Create: `src/bin/spread.rs`
- Modify: `Makefile` (`sim` target), `.gitignore` if `data/spread/` is not ignored like the other `data/` dirs

**Interfaces:**
- Consumes: Task 1 API and `structures::{build, KINDS}`.
- Produces: `data/spread/runs.csv` with header `kind,net_seed,role,theta,p,run,dot,seeds,reach,rounds`, one row per run, and `data/spread/curves.csv` with header `kind,role,theta,p,run,round,adopted`, cumulative adopters per round, written only for p ∈ {0.1, 0.3, 0.5} and the first 20 runs.

- [ ] **Step 1: Write the binary.** clap args: `--out-dir` (default `data/spread`), `--net-seeds` (default 10), `--runs` (default 50). The grid:
  - kinds = `KINDS`; roles = `ROLES`; θ ∈ {1, 2, 3}
  - p ∈ {0.01, 0.02, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.7, 1.0}
  - net seeds 1..=net_seeds; the hierarchical kind is deterministic, so it uses net seed 1 only
  - for run r, the role seed and the cascade seed are both `hash(net_seed, r)`, e.g. `net_seed * 1_000_003 + r`

- [ ] **Step 2: Add it to the `sim` target.** Add `cargo run -q --release --bin spread` to `sim`. Run `make sim`. Expected: both CSVs exist. `runs.csv` has 4 kinds × 4 roles × 3 θ × 11 p × runs × net seeds rows (the hierarchical kind with one net seed).

- [ ] **Step 3: Commit.** `git add src/bin/spread.rs Makefile && git commit -m "Spread: headless sweep to data/spread"`


### Task 2R: Revision 1 – conversation length, capped seed set, three roles

Supersedes the matching parts of Tasks 1 and 2. They are already committed; change them with new commits.

**Files:**
- Modify: `src/spread.rs`, `tests/spread.rs`, `src/bin/spread.rs`

**Interfaces (new; later tasks use these):**
- `pub enum Role { Hub, Edge, Random }`, `pub const ROLES: [&str; 3] = ["hub", "edge", "random"]`; `Role::parse` accepts exactly these.
- `pub fn seed_set(g: &Graph, dot: u32, seed: u64) -> Vec<u32>`: the dot first, then up to `MAX_SEED_NEIGHBOURS = 6` of its neighbours, chosen uniformly with `StdRng::seed_from_u64(seed)`; all of them, in adjacency order, if degree ≤ 6.
- `pub fn cascade(g: &Graph, seeds: &[u32], p: f64, theta: u32, d: u32, seed: u64) -> Spread`. `per_round[r]` = new adopters in round r. The vector runs up to the last round in which any dot was active, so trailing zeros are allowed.
- `reach` unchanged; return 0.0 when `n == n_seeds` (no NaN).
- runs.csv header: `kind,net_seed,role,theta,p,d,run,dot,seeds,reach,rounds`. curves.csv header: `kind,net_seed,role,theta,p,d,run,round,adopted`. Grid: d ∈ {1, 2, 3, 4, 5}; everything else as in Task 2.

- [ ] **Step 1: Update and add the failing tests** in `tests/spread.rs`:
  - Existing tests: switch to the new signatures with d = 1, drop the core assertions and pass a seed to `seed_set`.
  - `d_one_is_tell_once`: the star test from Task 1 with d = 1 still holds.
  - `longer_talk_reaches_more`: on `build("small-world", 1)`, with the random role, θ = 2, p = 0.5, average reach over seeds 0..50 → d = 5 mean > d = 1 mean.
  - `heard_counts_distinct_tellers`: a path a–b, b is the only neighbour of a; seed {a}, θ = 2, p = 1, d = 5 → b never adopts (one teller, told repeatedly).
  - `no_same_round_chaining`: a path of 6 dots, seed {0}, θ = 1, p = 1, d = 1 → `adopted_at[k] == Some(k)`.
  - `stops_when_nobody_is_active`: seed {a} in a graph with no neighbours for a; d = 3 → `per_round.len() == 1 + 3` at most, and the function returns.
  - `seed_set_is_capped`: the hub of `build("scale-free", 1)` → `len == 7`, first element is the hub, and all others are its neighbours; a dot with degree ≤ 6 → `len == 1 + degree`.
  - `reach_without_outsiders_is_zero`: a two-dot graph with both as seeds → `0.0`.
- [ ] **Step 2: Run `make test`.** Expected: compile errors or failures.
- [ ] **Step 3: Implement.** Store the distinct tellers per listener in a `Vec<Vec<u32>>` (tiny degrees) or a bitset. Draw the RNG in a fixed order: round → active tellers ascending → neighbours in adjacency order.
- [ ] **Step 4: Update the sweep binary.** Add the d dimension and the new headers in `src/bin/spread.rs`. Run `docker compose run --rm rust cargo run -q --release --bin spread`. Then run `make test`. Expected: green, and `runs.csv` has 31 × 3 × 3 × 11 × 5 × 50 = 767,250 rows.
- [ ] **Step 5: Commit.** Commit message: `Spread: conversation length, capped seed set, three roles`.

### Task 3: Checkpoint – what did the sweep show? (stop for Jens)

- [ ] **Step 1: Summarise the sweep.** In R (scratch, not committed), compute the mean reach per kind × θ × p × d, for each role.
- [ ] **Step 2: Report to Jens in German, without dramatising.** Answer two questions:
  - Does scale-free lead at θ = 1, and do the clustered structures (small-world, hierarchical) lead at θ = 2?
  - Where do hub, edge and random seeds differ?
  - How does d change the picture?

  Include the numbers. If a role collapses on a structure (identical dots), say so.
- [ ] **Step 3: Wait for Jens's go before Task 7.** Per the spec, the texts describe what came out. Do not retune the networks or the grid to produce an effect.

### Task 4: webcore API

**Files:**
- Modify: `webcore/src/lib.rs` (and its `#[cfg(test)]` module, or `webcore/tests/` if that is where its tests live)

**Interfaces:**
- Consumes: Task 1 API, `structures::build`.
- Produces (wasm-bindgen):
  - `pub fn spread_role_dot(kind: &str, net_seed: u32, role: &str, seed: u32) -> u32`
  - `pub fn spread(kind: &str, net_seed: u32, dot: u32, p: f64, theta: u32, d: u32, seed: u32) -> String`, which returns JSON `{"seeds": [u32], "adopted_at": [i32], "per_round": [u32], "reach": f64}`. `adopted_at` uses −1 for never.
  - `pub fn spread_roles() -> String` (JSON of `ROLES`).

- [ ] **Step 1: Write the failing test** `spread_matches_core`. For `("small-world", 1, dot 5, 0.3, 2, d 3, seed 9)`, the parsed JSON's `adopted_at` equals `cascade(&build(..).graph, &seed_set(.., 9), 0.3, 2, 3, 9).adopted_at`, mapped with `None → -1`, and `reach` equals `reach(..)`.
- [ ] **Step 2: Run `make test`.** Expected: FAIL, because `spread` is not defined.
- [ ] **Step 3: Implement the three functions.** Build the graph with `structures::build(kind, net_seed.into())`.
- [ ] **Step 4: Run `make test`.** Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -am "webcore: spread API"`

### Task 5: UI logic – route, run state, reach history

**Files:**
- Modify: `ui/src/lib/route.js`, `ui/src/lib/route.test.js`
- Create: `ui/src/lib/spread.js`, `ui/src/lib/spread.test.js`, `ui/src/composables/useSpread.js`

**Interfaces:**
- Produces:
  - Route `{ mode: 'spreading', kind }` ↔ `/<lang>/spreading/<kind>/`. p, θ and the seed stay out of the URL; they are view state, not indexable. `pagePaths` adds the four spreading pages per language.
  - `dotStates(adoptedAt: number[], seeds: number[], round: number) -> Uint8Array` with 0 = untouched, 1 = adopted, 2 = seed. Only dots with `0 ≤ adopted_at ≤ round` count as adopted.
  - `cumulative(perRound: number[]) -> number[]`
  - `addRun(history, run, max = 6) -> history`, where `run = { kind, p, theta, d, label, curve: number[] }`. The newest run goes first; the list is cut at `max`.
  - `useSpread()` returns `{ kind, p, theta, d, dot, result, round, states, history, start(kind), seedAt(dot), seedRole(role), reset() }`. It animates `round` from 0 to the last round at 0.6 s per round (`prefers-reduced-motion`: jump to the end). It restarts on any change of kind, p, θ, d or dot, and a restart cancels the running animation.

- [ ] **Step 1: Write the failing vitest tests.**
  - `route.test.js`: `/de/spreading/small-world/` parses to `{mode: 'spreading', kind: 'small-world'}`; `/de/spreading/nope/` parses to `null`; `toPath` gives the inverse; `pagePaths` contains `/en/spreading/scale-free/`.
  - `spread.test.js`:
    - `dotStates([0, 1, -1, 2], [0], 1)` equals `[2, 1, 0, 0]`.
    - `cumulative([3, 2, 0])` equals `[3, 5, 5]`.
    - `addRun` keeps at most 6 runs, newest first.
- [ ] **Step 2: Run them.** `cd ui && npx vitest run src/lib/route.test.js src/lib/spread.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `route.js` (parse, `toPath`, `pagePaths`), `spread.js` and `useSpread.js`. The composable calls `spread` and `spread_role_dot` from `../wasm/webcore.js` with net seed 1. It cancels its `requestAnimationFrame` loop on restart and on unmount.
- [ ] **Step 4: Run the tests again.** Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -am "UI: spreading route, run state, reach history"`

### Task 6: Page – controls, tap to seed, reach chart

**Files:**
- Modify: `ui/src/components/NetworkView.vue` (prop `states: Uint8Array`, emit `pick(id)` on tap/click of a dot), `ui/src/lib/draw.js` (fill adopted and seed dots when `states` is given), `ui/src/components/AppHeader.vue` (`MODES` += `'spreading'`), `ui/src/App.vue` (mode wiring, `FALLBACK.spreading = { mode: 'spreading', kind: KINDS[0] }`)
- Create: `ui/src/components/SpreadControls.vue`, `ui/src/components/ReachChart.vue`
- Test: `ui/src/lib/draw.test.js`

**Interfaces:**
- Consumes: `useSpread()` from Task 5 and the structure graph from `useStructure` (completed network; no reveal animation on this page: call `start(kind)`, then show it complete).
- Produces:
  - NetworkView `@pick="(id) => …"`. It fires only when the tap hits a dot, using the same hit test as the tooltip `pick`.
  - Colours: seed = `accent`, adopted = `ink`, untouched = `node`. No new colour tokens.

- [ ] **Step 1: Write the failing test** in `draw.test.js`: `paintNetwork` with `states = [2, 1, 0]` fills dot 0 with `color.accent`, dot 1 with `color.ink` and dot 2 with `color.node`. Use the existing mock-context pattern in that file.
- [ ] **Step 2: Run it.** `cd ui && npx vitest run src/lib/draw.test.js`. Expected: FAIL.
- [ ] **Step 3: Build the page.**
  - **SpreadControls:** structure segment (4), p slider 1–100 % in steps of 1, θ segment (1/2/3) labelled as need for persuasion, d segment (1–5) labelled as conversation length, role buttons (hub, edge, random) and one line "Start: tap a dot".
  - **ReachChart:** Observable Plot line chart of cumulative reach % over rounds. The current run is solid ink and earlier runs are faint, with a legend from `label`, plus a reset button. Follow the `MetricChart.vue` conventions.
  - **Page text:** one line on the seeded neighbourhood, from the content in Task 7.
- [ ] **Step 4: Run the tests and build.** Run `cd ui && npm test`, then `make web`. Expected: tests pass and check-site reports `ok` for every page, the 8 new spreading pages included.
- [ ] **Step 5: Check a phone screenshot.** Use the Playwright Docker image at 390×844 on `/de/spreading/scale-free/`. Tap the hub button and wait 5 s. Expected: dots are coloured and the curve is drawn. Tapping a dot restarts from there; tapping empty canvas changes nothing.
- [ ] **Step 6: Commit.** `git commit -am "UI: spreading page"`

### Task 7: Texts and report (after Jens's go from Task 3)

**Files:**
- Create: `content/spread.de.toml`, `content/spread.en.toml`, `analysis/R/spread.R`, `analysis/spread.qmd`, `analysis/en/spread.qmd`
- Modify:
  - `src/spread.rs` (`pub fn texts(lang) -> Texts`, loaded with `include_str!` like `structures::texts`)
  - `webcore/src/lib.rs` (`spread_texts(lang)`)
  - `ui/src/lib/prerender.js` (spreading page body)
  - `Makefile` (`REPORTS += spread`)
  - `tests/reports.rs` (`REPORTS` += `"spread"`)
  - `analysis/references.bib`
- Test: `tests/spread.rs`, `tests/reports.rs`, `ui/src/content.test.js`

**Interfaces:**
- `content/spread.<lang>.toml` keys: `title`, `lead`, `p_label`, `theta_label`, `theta_help` (array of 3: one contact / two friends / three friends), `d_label`, `roles` (table hub/edge/random → label), `seed_note` (the seeded-neighbourhood line), `reach_label`, `takeaway`, `source`, `report_link`. Plain text only: no TeX, no placeholders.

- [ ] **Step 1: Write the failing test** `texts_match_across_languages` in `tests/spread.rs`. Both languages parse, have the same keys, `theta_help.len() == 3`, and every role in `ROLES` has a label. In `tests/reports.rs`, `"spread"` joins `REPORTS`.
- [ ] **Step 2: Run `make test`.** Expected: FAIL (missing files).
- [ ] **Step 3: Write the texts and the report.**
  - **Texts:** write the DE and EN texts from the Task 3 findings.
  - **Report:** `spread.R` reads `data/spread/*.csv`. The figures are:
    - final reach vs p, one panel per θ, one line per kind, for role = hub, with a band, one figure per d ∈ {1, 3, 5} from the 10th to the 90th percentile;
    - hub against edge against random;
    - example curves from `curves.csv`.

    Every number in the prose comes from inline R, and every qualitative claim sits behind `stopifnot`. The `.qmd` files hold prose and empty labelled chunks only.
  - **References:** add Kempe et al. 2003, Centola & Macy 2007, Centola 2010, Kitsak et al. 2010 and Pastor-Satorras & Vespignani 2001 to `references.bib`, each after resolving its DOI at doi.org.
  - **Links:** link the report from the page.
- [ ] **Step 4: Run the checks.** Run `make test`, `make report` and `make web`. Expected: all pass, and check-site reports `ok`.
- [ ] **Step 5: Commit.** `git commit -am "Spread: texts and report"`

### Task 8: Links, docs, PR

**Files:**
- Modify: `ui/src/components/StructureCard.vue` or the structures text (a link "see how an idea spreads here"), `README.md` (paths table: `src/spread.rs`, `src/bin/spread.rs`, `content/spread.*`, the report), `CLAUDE.md` only if a new quirk came up.

- [ ] **Step 1: Add the links and the README rows.** Run `make web`. Expected: check-site `ok`.
- [ ] **Step 2: Commit, push the branch and open the PR.** Push the branch and open the PR with the repo's PR body conventions. Then run merge-branch. Jens decides on the merge and on `make publish`.
