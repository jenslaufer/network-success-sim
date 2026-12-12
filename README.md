# network-success-sim

Agent-based simulations of Albert-László Barabási's network science and his "laws of success"
(*The Formula*), built on [krABMaga](https://github.com/krABMaga/krABMaga) (Rust ABM framework)
with Bevy visualization in the browser.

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
- **Measuring**: headless runs write CSV to `data/`; R/Quarto reports in `analysis/` do the fitting.
- **Watching**: `src/bin/viz/` – Bevy via krABMaga's `visualization_wasm`, a web app in `web/`, served by nginx and reachable from the phone through a Cloudflare quick tunnel. Never used for findings.
- **Watching, JavaScript version (trial, `/v2/`)**: `webcore/` compiles the same `NetState` and krABMaga schedule to a small wasm module without the Bevy app; `ui/` draws it with Vue, d3-force and Observable Plot. Hover shows a node's arrival, contacts and fitness.
- **Toolchain**: Rust only in Docker (`Dockerfile`, `compose.yaml`). R, Quarto and `poweRlaw` on the host.

| Path | Content |
|---|---|
| `src/graph.rs` | undirected adjacency-list graph |
| `src/net.rs` | growing networks as a krABMaga simulation: Barabási–Albert, Bianconi–Barabási fitness, or the Erdős–Rényi null model with the same edge count |
| `src/robust.rs` | random failure vs. targeted attack: giant component while removing nodes (union–find) |
| `src/er.rs` | Erdős–Rényi G(n, M), the null model |
| `src/stats.rs` | degree counts, discrete power-law MLE (sanity check) |
| `src/export.rs` | node CSV (`id,birth,degree,fitness`), edge list (`from,to`) |
| `src/layout.rs` | force-directed layout for the web app |
| `src/metrics.rs` | degree CCDF, distances, clustering, betweenness, coreness, neighbour degree |
| `src/bin/viz/` | web app: growing network, switch BA ↔ random network ↔ fitness, live metric panel at three depths (`panel.rs`) |
| `src/series.rs` | chart data per metric (points, theory, axes), shared by both web apps |
| `webcore/` | wasm module for the JavaScript app: `Sim` (grow, nodes, edges, facts, series), texts as JSON |
| `ui/` | JavaScript web app (Vue, Vite, Tailwind, d3-force, Observable Plot) → `web/v2/` |
| `src/explain.rs`, `content/explain.toml` | panel texts per metric × depth (everyday / understand / maths) × model, with live numbers |
| `tests/` | model and layout tests |
| `analysis/ba_powerlaw.qmd` | step 1 report: power-law fit |
| `analysis/network_metrics.qmd` | eight metric distributions, BA vs. ER, with explanations |
| `analysis/fitness.qmd` | step 2 report: growth exponent per fitness, who becomes a hub, overtaking |
| `analysis/robustness.qmd` | step 2 report: failure vs. attack for BA, ER and fitness |

## Usage

```sh
make image    # build the Rust image once
make test     # tests
make sim      # BA and fitness, N=100,000, m=3, seeds 1–5 → data/ba/, data/fitness/;
              # BA + ER edge lists, N=10,000 → data/metrics/; attack runs, 3 models × 5 seeds → data/robust/
make report   # analysis/*.html
make web      # wasm web app → web/pkg/
make web2     # JavaScript web app → web/v2/ (Node on the host)
make up       # web app: http://127.0.0.1:8788 (Bevy), /v2/ (JavaScript) + HTTPS tunnel
make url      # tunnel address for the phone (new on every restart)
make down
```

CLI: `docker compose run --rm rust cargo run --release -- --model ba|er|fitness --n 100000 --m 3 --seed 1 --out nodes.csv --edges edges.csv --attack attack.csv`
(ER gets the same edge count as BA(n, m). `--attack` writes the giant component per removed node, for random and degree order.)

The web app's right panel has two switches. **Model** picks Barabási–Albert, the random network or the fitness model; switching restarts growth. In the fitness model, node shade shows fitness (dark = fit) and size shows degree.
**Depth** sets how the chosen metric is explained:

- *Alltag* (everyday): one live number, a plain question as the menu entry, and what it means in real life.
- *Verstehen* (understand): the distribution chart and how to read it.
- *Mathematik* (maths): the chart, formulas, live estimates against theory, and a link to the report section.

To edit the wording, change `content/explain.toml` and run `make test web`.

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
