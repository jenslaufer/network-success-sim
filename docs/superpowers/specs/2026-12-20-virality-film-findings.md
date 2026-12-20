# Virality film – what the runs show (checkpoint, Task 4)

Source: `data/film/runs.csv` (net seed 1, 200 runs per setting) and the new report sections `#kipppunkt`, `#glueck`, `#sender-oder-kette` in `analysis/spread.qmd`. "Random start" = role `random`, one dot (θ = 1) or dot plus neighbours (θ ≥ 2). Numbers rounded.

| # | Scene (spec) | Setting from the runs | What it shows | Verdict |
|---|---|---|---|---|
| 1 | Same idea, two fates | scale-free, random start, p = 25 %, d = 1, θ = 1; run 3 (reach 0 %) vs run 0 (61 %) | Identical idea and network, only chance (and the random start) differs: one dies at once, one reaches 61 %. Over 200 runs the median is 56 %, yet two in five reach almost nobody (under 5 %). | **keep**, now built on luck instead of a changed setting |
| 2 | The tipping point | θ = 1, d = 1, random start, p 1 %–100 % | No sharp switch at N = 625: mean reach climbs from 10 % to 90 % over a range (small world 31–49 %, hub networks 15–56 %). The sharpness sits in single runs: at the top of the steep range a run reaches almost nobody or more than half. | **reframe**: "the switch is in each run, not in the average" — merge with scene 5 |
| 3 | Hubs lower the bar | p = 20 %, d = 1, random start | Scale-free 20 %, hierarchical 25 %, random 10 %, small world 1 % mean reach. Networks with hubs start spreading earliest. | **keep** |
| 4 | Duration beats strength | random start, θ = 1: p = 10 % × 3 rounds vs p = 25 % and 30 % × 1 round | 3 × 10 % gives each friend ≈ 27 % in total. Reach lands between the 25 % and 30 % single rounds (random 44 % vs 35 % / 55 %; scale-free 39 % vs 35 % / 49 %). The earlier comparison with 20 % × 1 compared unequal ideas. | **reframe**: talking longer works like a stronger idea; the total chance per friend counts |
| 5 | Luck | scale-free and random network at the top of their steep step, 200 runs | Few runs land in between (< 10 %); outcomes split into "nobody" and "more than half". From the biggest hub of a scale-free network no run dies. | **keep** (absorbs scene 2) |
| 6 | Complex contagion | θ = 2, d = 3 | Random network: never spreads (0–0.2 %) even at p = 100 %. Small world: ~100 % at p = 100 %, 17 % at 50 %. Scale-free from the hub: 93 % at 50 %, from the edge 47 %. θ = 3: almost nothing anywhere. | **keep** |
| 7 | Broadcast or chain | θ = 1, hub vs edge start, matched p and reach | Our hub's tree is clearly flatter only in scale-free runs that reach ≥ 90 % (11–19 % flatter). Elsewhere start barely matters. The network decides the shape: hierarchical ~5, scale-free ~7, random ~10, small world ~21 (median structural virality, p = 50 %; star = 2). | **reframe**: "the network, not the start, shapes the cascade; a real broadcast (one account → millions) is beyond a 625-dot model" + Goel card |
| 8 | Novelty travels | reality card (Vosoughi et al. 2018) | — | keep as reality card, link to p |
| 9 | What remains | — | — | keep |

Proposed order: 1 Hook (luck) → 3 Hubs → 4 Duration → 5 Luck (with tipping point) → 6 Complex contagion → 7 Network shapes the cascade + broadcast card → 8 Novelty → 9 What remains. Eight scenes.
