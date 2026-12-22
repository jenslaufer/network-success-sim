# network-success-sim

**Why do a few get almost everything?** This project rebuilds Albert-László Barabási's network science
and his "laws of success" (*The Formula*) as agent-based simulations, and lets you watch them in the
browser, in German and English.

**Open it:** https://network.solytics.de · **Film** (about 5 minutes, with voice-over):
[English](https://network.solytics.de/en/film/) · [Deutsch](https://network.solytics.de/de/film/)

![Tour, chapter 1: a network grows dot by dot; newcomers prefer dots that already have many links, and a few hubs end up with a large share of all links.](docs/screens/tour.png)

## How it works

1. **Simulate.** A network grows one dot at a time. Each newcomer links to a few others, by a rule:
   *rich get richer* (Barabási–Albert), *pure chance* (Erdős–Rényi), or *quality times popularity*
   (Bianconi–Barabási fitness). The models are written in Rust on the
   [krABMaga](https://github.com/krABMaga/krABMaga) framework.
2. **Measure.** The same models run headless with up to 100,000 dots and several seeds. They write
   CSV files; R and Quarto fit the distributions and write five reports with figures, sources and
   the maths.
3. **Watch.** The Rust code is compiled to WebAssembly and runs in your browser. You see a small
   network (400 to 625 dots) grow live, with the numbers next to it in everyday words. The browser
   is for seeing what happens; every number the texts rely on comes from the reports.

## What you can do

- **Tour:** six chapters, from "rich get richer" to Barabási's five laws of success, each with a
  takeaway for everyday life and its source.
- **Explore:** pick a rule and a question (who gets the links, how far apart are people, who holds
  the network together) and watch the answer form.
- **Structures:** four kinds of network side by side: random, small world, scale-free and
  hierarchical, with a table of their key numbers.

  ![Structures: the hierarchical network, small tight groups grouped into larger ones around one centre, next to a table comparing all four structures.](docs/screens/structures.png)

- **Spreading:** where should you place an idea so it spreads? Set how convincing it is, how many
  friends must have it first and how long people talk about it, then tap a dot to start there.

  ![Spreading: started at the biggest hub of a scale-free network (ringed), the idea reached 98 % of the dots.](docs/screens/spreading.png)

- **Reports:** the measurements behind every claim, in German and English.

  ![Report on spreading: share reached against contagion strength for the four structures.](docs/screens/report.png)

- **Film:** the virality story in eight scenes, built from the simulation's own runs.

  ![Film, scene 4: 200 runs with the same settings either die out or reach 50 to 65 %; the average of 35 % hides that.](docs/screens/film.png)

## Licence

- Code: [MIT](LICENSE). Use it for anything; keep the copyright notice.
- Content (texts, reports, figures, films, screenshots): [CC BY 4.0](LICENSE-CONTENT.md). Share and
  adapt it, also commercially, with credit: *Jens Laufer, network-success-sim, https://network.solytics.de*.
- Third-party parts keep their own licences: [THIRD_PARTY.md](THIRD_PARTY.md); the site serves their
  notices at `/third-party-licenses.txt`.

This is an independent project. It reproduces published findings of Albert-László Barabási and
others; it is not affiliated with, endorsed or reviewed by them. The tour, structures, spreading
and film pages and every report cite the studies they draw on.

# For developers

## Research questions

1. **Scale-free networks** – do growth + preferential attachment yield a power-law degree distribution and hubs?
2. **Robustness** – random failure vs. targeted attack on hubs (size of the giant component).
3. **Bianconi–Barabási fitness** – attachment ∝ fitness × degree. When does a latecomer overtake? When does winner-takes-all set in?
4. **Laws of success** – (1) without measurable performance the network decides, (2) performance is bounded, success is not,
   (3) previous success × fitness = future success, (4) teams: credit goes to one (by visibility),
   (5) random impact rule / Q-factor.
5. **Spreading** – how far does an idea travel through a random, small-world, scale-free or hierarchical network? Where it starts, how many contacts must adopt it (threshold), how convincing it is (p), how many friends must have it first (θ), how long people keep talking about it (d).
6. **Art market** – starting at the centre vs. the periphery of an institution network.

## Architecture

- **Model** (`src/`): pure Rust plus krABMaga's `State`/`Schedule`/`Agent`. Each step an `Arrival` agent adds one node.
- **Measuring**: headless runs write CSV to `data/`; R/Quarto reports in `analysis/` do the fitting, in German (`analysis/*.qmd`) and English (`analysis/en/*.qmd`); both run the same code from `analysis/R/`.
- **Watching**: `webcore/` compiles the same `NetState` and krABMaga schedule to a wasm module; `ui/` draws it with Vue, d3-force, Observable Plot and KaTeX into `web/`, served locally by nginx (phone preview through a Cloudflare quick tunnel) and published at https://network.solytics.de. Never used for findings.
- **Toolchain**: Rust only in Docker (`Dockerfile`, `compose.yaml`). R, Quarto and `poweRlaw` on the host.

| Path | Content |
|---|---|
| `src/graph.rs` | undirected adjacency-list graph |
| `src/net.rs` | growing networks as a krABMaga simulation: Barabási–Albert, Bianconi–Barabási fitness, or the Erdős–Rényi null model with the same edge count |
| `src/robust.rs` | random failure vs. targeted attack: giant component while removing nodes (union–find) |
| `src/er.rs` | Erdős–Rényi G(n, M), the null model |
| `src/stats.rs` | degree counts, discrete power-law MLE (sanity check) |
| `src/export.rs` | node CSV (`id,birth,degree,fitness`), edge list (`from,to`) |
| `src/metrics.rs` | degree CCDF, distances, clustering, betweenness, coreness, neighbour degree |
| `src/series.rs` | chart data per metric (points, theory, log axes) |
| `webcore/` | wasm module for the web app: `Sim` (grow, nodes, edges, facts, series), texts and laws as JSON |
| `ui/` | web app (Vue, Vite, Tailwind, d3-force, Observable Plot, KaTeX) → `web/`; `npm test` typesets every formula |
| `src/spread.rs` | threshold contagion on the four structures: start place (hub, edge, random, or a tapped dot), per-conversation spread chance p, threshold θ, conversation length d (rounds an adopter keeps talking), rounds |
| `src/bin/spread.rs` | headless sweep over structure × start × p × θ × d → `data/spread/` (also run by `make sim`) |
| `src/explain.rs`, `content/explain.{de,en}.toml` | card texts per metric × depth (everyday / chart / maths) × model, with live numbers and TeX |
| `content/laws.{de,en}.toml` | Barabási's five laws of success, and what each model shows of them live |
| `content/story.{de,en}.toml` | the six tour chapters: rule, question, network mark, laws, title, lead, takeaway, source |
| `content/spread.{de,en}.toml` | spreading page: controls, run labels, lead and takeaway (rounded report findings; update them when the runs change) |
| `src/film.rs`, `src/bin/film.rs` | film runs: settings grid, one run per setting and seed, narration texts; headless sweep → `data/film/runs.csv` (also run by `make sim`); `--narration DIR` writes the texts for `make voice` |
| `content/film.{de,en}.toml` | film scenes, captions and narration (rounded report findings; update them when the runs change) |
| `voice/` | Piper in Docker: pinned voices (`voices.tsv`, sha256) → `web/film/audio/` |
| `film/` | `Dockerfile` (Playwright + ffmpeg), narration texts, recorded `virality.{de,en}.mp4` (git-ignored) |
| `analysis/references.bib` | bibliography shared by all reports |
| `tests/` | model, metric and text tests |
| `analysis/ba_powerlaw.qmd` | step 1 report: power-law fit |
| `analysis/network_metrics.qmd` | eight metric distributions, BA vs. ER, with explanations |
| `analysis/fitness.qmd` | step 2 report: growth exponent per fitness, who becomes a hub, overtaking |
| `analysis/robustness.qmd` | step 2 report: failure vs. attack for BA, ER and fitness |
| `analysis/spread.qmd` | spreading report: reach by structure, start place, p, θ and d |
| `analysis/en/` | the same five reports in English (they use the German section anchors, e.g. `#kipppunkt`, `#glueck`, `#sender-oder-kette`) |
| `analysis/R/` | report code, one `## ---- label` section per chunk; `common.R` holds the language helpers (`tr`, `fmt`, `num`, `pct`) |

## Usage

```sh
make image    # build the Rust image once
make test     # tests
make sim      # BA and fitness, N=100,000, m=3, seeds 1–5 → data/ba/, data/fitness/;
              # BA + ER edge lists, N=10,000 → data/metrics/; attack runs, 3 models × 5 seeds → data/robust/
make report   # analysis/*.html and analysis/en/*.html → web/reports/ and web/reports/en/
make web      # web app → web/ (wasm core in Docker, UI tests + build with Node on the host)
make voice    # narration → web/film/audio/ (Piper in Docker)
make film     # after voice + web: the film recorded to film/virality.{de,en}.mp4 (Docker, real time, ~5 min per language)
make publish  # clean main only: report + voice + web → the public site repo (see Deploy)
make up       # web app: http://127.0.0.1:8788 + HTTPS tunnel
make url      # tunnel address for the phone (new on every restart)
make down
```

CLI: `docker compose run --rm rust cargo run --release -- --model ba|er|fitness --n 100000 --m 3 --seed 1 --out nodes.csv --edges edges.csv --attack attack.csv`
(ER gets the same edge count as BA(n, m). `--attack` writes the giant component per removed node, for random and degree order.)

The app has four modes (design and flow: `docs/redesign/ux.md`, look: `docs/redesign/design-variant-2.html`):

- **Tour** (default): six chapters with Back/Next — rich get richer (BA), pure chance (ER), quality + timing (fitness), who holds it together (betweenness), your friends have more friends, and Barabási's five laws of success (*The Formula*, 2018), each with a takeaway and its source. Laws 4 (team credit) and 5 (Q-factor) are not simulated.
- **Explore**: pick one of three rules and one of six questions.
- **Structures**: four kinds of network with 625 dots each, side by side: random (Erdős–Rényi), small world (Watts–Strogatz), scale-free (Barabási–Albert) and hierarchical (Ravasz–Barabási). Each is drawn link by link; a table compares links, contacts, clustering and distances of all four, two log-log charts show degree spread and clustering by degree. Built in `src/structures.rs`, texts in `content/structures.{de,en}.toml`. It shows structure; it measures nothing the reports rely on.
- **Spreading**: pick a structure, where the idea starts (hub, edge, random), how convincing it is (p, slider), how many contacts must adopt it first (θ: 1, 2 or 3) and how many rounds an adopter keeps talking about it (d: 1 to 5). The page opens with every dot untouched and waits: a tap on a dot or a role button starts the run, and the start dot's contacts, its rank and the network mean show in the network's bottom left corner. Each run shows the reach per round, counted beyond the starters, as one line; earlier runs stay as faint lines. It opens at p 50 %, θ 2, d 3, settings where the start place matters, with no start chosen. Seeds are red, the chosen start dot with an ink ring, adopters dark slate (`--color-adopted`), untouched dots light grey-blue (`--color-untouched`); the reach so far sits in the network's top right corner. Linked from each structures page. Model in `src/spread.rs`, sweep in `src/bin/spread.rs`; the report is the measurement, the page only shows it.

Every card starts in everyday words (live number, what you see, where in life, "for you", source). "Show the chart" opens the distribution and how to read it; "The maths" below it opens formulas, live estimates and a link to the report section. The network grows on its own (slow, then faster); "Watch again" starts a new run. It marks what the text names: the newest dot, the top 5 % and the biggest hub. A compare strip keeps the result of each rule. States are linkable (`/en/tour/3/`, `/de/explore/#ba/distance`; old `#tour/3` links redirect). Size shows contacts; in the fitness rule, shade shows quality.

To edit the wording, change `content/*.de.toml` and `content/*.en.toml` together and run `make test web`. Formulas are TeX between `$…$`.

## Deploy

`make publish` builds reports and app, then replaces the content of the public repo
`Solytics/network-success-sim-site` (`SITE_REPO`) with `web/` and pushes; GitHub Pages serves it at
https://network.solytics.de. It refuses to run unless the tree is clean and `HEAD` equals `origin/main`, empties
`web/` first, and commits as Jens (GitHub noreply address). Only `web/` is ever public.
It does not re-run the simulations: reports render from the CSV files in `data/`. After a change to the
model in `src/`, run `make sim` before publishing, or the site shows numbers from the old model.

| URL | Content |
|---|---|
| `/` | English chapter 1, canonical `/en/tour/1/` |
| `/en/tour/1/` … `/en/tour/6/`, `/de/tour/1/` … `/de/tour/6/` | tour chapters |
| `/en/explore/`, `/de/explore/` | Explore; rule and question in the hash (`#ba/distance`) |
| `/en/structures/<kind>/`, `/de/structures/<kind>/` | the four structures |
| `/en/spreading/<kind>/`, `/de/spreading/<kind>/` | spreading of an idea on each structure |
| `/en/film/`, `/de/film/` | the virality film: player with voice-over and a credit line for the voices |
| `/reports/<r>.html`, `/reports/en/<r>.html` | the five reports in German and English |

Every page URL is a prerendered `index.html` (status 200): `ui/scripts/prerender.mjs` runs one fixed-seed
simulation per model and writes the chapter's text, title, description, canonical, hreflang and
Open Graph tags (logic: `ui/src/lib/prerender.js`, `site.js`). The Vue app mounts over it; the
language comes from the path. `ui/scripts/check-site.mjs` fails the build if a page lacks text
(≥ 300 characters), a unique title, canonical, hreflang or its sitemap entry. `robots.txt`, `CNAME`,
`404.html`, `.nojekyll` and `og.png` (an app screenshot, 1200 × 630) live in `ui/public/`.

No page loads anything from another host: the reports use MathJax from `/mathjax/` (copied from
`ui/node_modules/mathjax` by `make web`), fonts are self-hosted, and the site check fails on any
third-party script, stylesheet, font, image or fetch in `web/`. Every page links the operator's
Impressum and Datenschutz (solytics.de) in its footer.
Every app page and report footer also links the source code and `/third-party-licenses.txt`, and says the project is independent.
`make web` writes that file: `webcore/licenses.sh` (in Docker) copies the licence and copyright files of every crate in the
wasm core's `cargo metadata` graph to `ui/licenses/` (git-ignored), then `ui/scripts/licenses.mjs` adds the
npm packages in the build (production dependencies plus MathJax and Tailwind) and prints each component with its source address and each licence text once; it fails if most crates lack a text.
`LICENSE` is copied to `web/LICENSE.txt`; the site check fails if either file is missing.

## Results

### Step 1 – Barabási–Albert (2026-12-07)

N = 100,000, m = 3, 5 seeds.

- The degree CCDF matches the exact solution P(K ≥ k) = m(m+1)/(k(k+1)) over three decades.
- Discrete MLE with estimated k_min (poweRlaw): **γ = 2.89 ± 0.03** (expected 3; k_min 8–18).
  A fixed small k_min underestimates γ: the exact distribution has local slope −2.74 at k = 10.
- Largest hubs: 773–1,381 links at mean degree 6.
- First-mover advantage: final degree follows m·√(N/tᵢ).

### Network metrics – BA vs. random (2026-12-07)

N = 10,000, 29,994 edges, mean degree 6 in both; metrics with igraph.

- Hubs: max degree 291 (BA) vs. 16 (ER). Betweenness of the top node: 10.5 % vs. 0.26 % of all shortest paths.
- Smaller world: mean distance 4.29 vs. 5.34, diameter 7 vs. 10.
- Every BA node has coreness 3 (follows from the construction rule); ER: 79 % in a 4-core.
- Clustering near zero in both: the BA model lacks the triangles of real social networks.
- Disassortative: in BA the least connected nodes have the best-connected neighbours.

### Step 2 – Fitness (2026-12-09)

Bianconi–Barabási, η ~ U[0, 1), N = 100,000, m = 3, 5 seeds; Π ∝ η·k (rejection sampling on the endpoint list).

- Growth exponent per fitness follows β = η/C with C = 1.255, slightly below it at high η.
- Overtaking gets more common: in 22 % of random node pairs the younger has more links (BA: 16 %).
- The top stays early: the largest hub is fit (η ≈ 0.94) *and* early (arrival rank ≈ 10).
  Theory: a latecomer (η = 1, step 1,000) passes an early node (step 10) with η = 0.9 only at N ≈ 10²¹.
- Broader distribution: γ = 2.56 ± 0.06 (BA 2.89); largest hub 5.7× the BA hub, ~1 % of all edge ends: no winner-takes-all.

### Step 2 – Robustness (2026-12-09)

N = 10,000, m = 3, 5 seeds; removal at random or by initial degree. Fraction removed when the giant component falls below 5 %:

| | random failure | targeted attack |
|---|---|---|
| BA | 84 % | 27 % |
| random network | 81 % | 53 % |
| fitness | 84 % | 18 % |

The more concentrated the hubs, the faster an attack breaks the network. Molloy–Reed predicts the random-network threshold (83 %); for the scale-free networks it predicts 94–98 %, blurred at this N.

## Roadmap

- Attack mode for watching: remove nodes live, at random or hubs first.
- Step 3: laws of success as scenarios with parameter sweeps (krABMaga `explore`).
- Art market (research question 5): starting at the centre vs. the periphery of an institution network.

## Film voice-over

`make voice` writes the film's narration texts (`film/narration/`), renders them with Piper in Docker (`voice/`) and encodes `web/film/audio/<lang>/<scene>.mp3` (mono, 96 kbit/s) plus `durations.json`. Models are downloaded into `voice/models/` (git-ignored) at a pinned `piper-voices` revision and checked against the sha256 in `voice/voices.tsv`; a mismatch fails. Piper output varies slightly per render, so every `make voice` regenerates `durations.json`.

`make film` records the built film page (`/<lang>/film/?record=1`) at 1920×1080 with Playwright's Chromium in Docker (`film/Dockerfile`, served by `ui/scripts/serve.mjs`), then `ui/scripts/record-film.mjs` cuts the lead-in up to the film clock's start (`window.__filmStart`), lays each scene's mp3 at its timeline start and encodes `film/virality.<lang>.mp4` (H.264 30 fps + AAC; git-ignored). The npm `playwright` version in the Dockerfile must equal the image tag.

| Language | Voice | Licence | Source |
|---|---|---|---|
| de | `de_DE-thorsten-high` | CC0 | https://github.com/thorstenMueller/Thorsten-Voice |
| en | `en_GB-alba-medium` | CC BY 4.0 (credit: Alba voice, CSTR, University of Edinburgh) | https://datashare.ed.ac.uk/handle/10283/3270 |

The film page shows this credit under the player.
