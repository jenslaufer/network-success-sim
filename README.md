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
- **Toolchain**: Rust only in Docker (`Dockerfile`, `compose.yaml`). R, Quarto and `poweRlaw` on the host.

| Path | Content |
|---|---|
| `src/graph.rs` | undirected adjacency-list graph |
| `src/net.rs` | growing networks as a krABMaga simulation: Barabási–Albert, or the Erdős–Rényi null model with the same edge count |
| `src/er.rs` | Erdős–Rényi G(n, M), the null model |
| `src/stats.rs` | degree counts, discrete power-law MLE (sanity check) |
| `src/export.rs` | node CSV (`id,birth,degree`), edge list (`from,to`) |
| `src/layout.rs` | force-directed layout for the web app |
| `src/metrics.rs` | degree CCDF, distances, clustering, betweenness, coreness, neighbour degree |
| `src/bin/viz/` | web app: growing network, switch BA ↔ random network, live metric panel at three depths (`panel.rs`) |
| `src/explain.rs`, `content/explain.toml` | panel texts per metric × depth (everyday / understand / maths) × model, with live numbers |
| `tests/` | model and layout tests |
| `analysis/ba_powerlaw.qmd` | step 1 report: power-law fit |
| `analysis/network_metrics.qmd` | eight metric distributions, BA vs. ER, with explanations |

## Usage

```sh
make image    # build the Rust image once
make test     # tests
make sim      # BA, N=100,000, m=3, seeds 1–5 → data/ba/; BA + ER edge lists, N=10,000 → data/metrics/
make report   # analysis/*.html
make web      # wasm web app → web/pkg/
make up       # web app: http://127.0.0.1:8788 + HTTPS tunnel
make url      # tunnel address for the phone (new on every restart)
make down
```

CLI: `docker compose run --rm rust cargo run --release -- --model ba|er --n 100000 --m 3 --seed 1 --out nodes.csv --edges edges.csv`
(`--out` BA only; ER gets the same edge count as BA(n, m).)

The web app's right panel has two switches. **Model** picks Barabási–Albert or the random network; switching restarts growth.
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

## Roadmap

- Step 2: fitness model (Bianconi–Barabási) and attack test.
- Step 3: laws of success as scenarios with parameter sweeps (krABMaga `explore`).
