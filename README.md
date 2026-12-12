# network-success-sim

Agent-based simulations of Albert-László Barabási's network science and his "laws of success"
(*The Formula*), built on [krABMaga](https://github.com/krABMaga/krABMaga) (Rust ABM framework),
watched in a browser app in German and English.

## Research questions

1. **Scale-free networks** – do growth + preferential attachment yield a power-law degree distribution and hubs?
2. **Robustness** – random failure vs. targeted attack on hubs (size of the giant component).
3. **Bianconi–Barabási fitness** – attachment ∝ fitness × degree. When does a latecomer overtake? When does winner-takes-all set in?
4. **Laws of success** – (1) without measurable performance the network decides, (2) performance is bounded, success is not,
   (3) previous success × fitness = future success, (4) teams: credit goes to one (by visibility),
   (5) random impact rule / Q-factor.
5. **Art market** – starting at the centre vs. the periphery of an institution network.

## Architecture

- **Model** (`src/`): pure Rust plus krABMaga's `State`/`Schedule`/`Agent`. Each step an `Arrival` agent adds one node.
- **Measuring**: headless runs write CSV to `data/`; R/Quarto reports in `analysis/` do the fitting, in German (`analysis/*.qmd`) and English (`analysis/en/*.qmd`); both run the same code from `analysis/R/`.
- **Watching**: `webcore/` compiles the same `NetState` and krABMaga schedule to a wasm module; `ui/` draws it with Vue, d3-force, Observable Plot and KaTeX into `web/`, served by nginx and reachable from the phone through a Cloudflare quick tunnel. Never used for findings.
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
| `src/explain.rs`, `content/explain.{de,en}.toml` | panel texts per metric × depth (everyday / understand / maths) × model, with live numbers and TeX |
| `content/laws.{de,en}.toml` | Barabási's five laws of success, and what each model shows of them live |
| `tests/` | model, metric and text tests |
| `analysis/ba_powerlaw.qmd` | step 1 report: power-law fit |
| `analysis/network_metrics.qmd` | eight metric distributions, BA vs. ER, with explanations |
| `analysis/fitness.qmd` | step 2 report: growth exponent per fitness, who becomes a hub, overtaking |
| `analysis/robustness.qmd` | step 2 report: failure vs. attack for BA, ER and fitness |
| `analysis/en/` | the same four reports in English |
| `analysis/R/` | report code, one `## ---- label` section per chunk; `common.R` holds the language helpers (`tr`, `fmt`, `num`, `pct`) |

## Usage

```sh
make image    # build the Rust image once
make test     # tests
make sim      # BA and fitness, N=100,000, m=3, seeds 1–5 → data/ba/, data/fitness/;
              # BA + ER edge lists, N=10,000 → data/metrics/; attack runs, 3 models × 5 seeds → data/robust/
make report   # analysis/*.html and analysis/en/*.html → web/reports/ and web/reports/en/
make web      # web app → web/ (wasm core in Docker, UI tests + build with Node on the host)
make up       # web app: http://127.0.0.1:8788 + HTTPS tunnel
make url      # tunnel address for the phone (new on every restart)
make down
```

CLI: `docker compose run --rm rust cargo run --release -- --model ba|er|fitness --n 100000 --m 3 --seed 1 --out nodes.csv --edges edges.csv --attack attack.csv`
(ER gets the same edge count as BA(n, m). `--attack` writes the giant component per removed node, for random and degree order.)

The header picks the **model** (Barabási–Albert, random network, fitness; switching restarts growth), the speed and the language (DE/EN). In the fitness model, node shade shows fitness (dark = fit); size shows degree. Hover or tap a node for its arrival step, contacts and fitness.

The panel has two views. **Five laws** lists Barabási's laws of success (*The Formula*, 2018); for laws 1–3 it shows what the chosen model does, with live numbers. Laws 4 (team credit) and 5 (Q-factor) are not simulated yet.
**Measures** explains one metric at three depths:

- *Alltag* (everyday): one live number, a plain question as the menu entry, and what it means in real life.
- *Verstehen* (understand): the distribution chart and how to read it.
- *Mathematik* (maths): the chart, formulas, live estimates against theory, and a link to the report section.

To edit the wording, change `content/*.de.toml` and `content/*.en.toml` together and run `make test web`. Formulas are TeX between `$…$`.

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
