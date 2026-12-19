# Spreading an idea – design

Status: agreed with Jens on 2026-12-19; revised the same day after the first sweep (see *Revision 1*).

## Intent

Jens asked: how does an idea spread through a network, and where do you seed it? The page lets a viewer pick one of the four structures, set how viral the idea is, choose the starting dot, and watch how far the idea gets.

It answers a question Jens raised earlier: Barabási's hubs versus Watts's local clustering, which one matters? The answer depends on the idea:

- **Simple contagion** (a rumour; one contact is enough): scale-free networks win, because hubs carry it (Pastor-Satorras & Vespignani 2001).
- **Complex contagion** (a belief or behaviour; you need confirmation from several friends): clustered networks win, because friends who know each other confirm it twice (Centola & Macy 2007; Centola 2010).
- **Seed:** the best spreaders sit in the core of the network, not necessarily at its biggest hub (Kitsak et al. 2010).

All references are from memory. Resolve each DOI before it enters `analysis/references.bib`.

## Goals

- A new page "Ausbreitung" / "Spreading" (third mode next to tour, explore and structures), prerendered per URL in DE and EN.
- The same four networks as the structures page (`src/structures.rs`, N = 625, same seeds), so the two pages show the same dots.
- Two virality parameters, and nothing more:
  - **p, contagion strength:** each adopter tells each neighbour once; the idea passes with probability p. A slider from 1 % to 100 %.
  - **θ, threshold:** a dot adopts once it has heard the idea from θ different neighbours. Choices 1, 2 and 3. θ = 1 is the independent cascade model (Kempe, Kleinberg & Tardos 2003); θ ≥ 2 is a complex contagion.
  - Forgetting is built in: every adopter tells each neighbour only once, so a weak idea dies out on its own.
- **Seed choice:**
  - Tap a dot in the network.
  - Or press a role button: biggest hub (max degree), core (max coreness; ties → highest degree), edge (min coreness), random. The roles also exist in the other networks, so switching structure keeps a comparable seed.
  - With θ ≥ 2 a single seed can never convince anyone. The seed is therefore the chosen dot **plus its neighbours** (a seeded neighbourhood, as in Centola's experiments), **for every θ**, so the θ panels start from the same seed set. Reach is reported as the share beyond the seeds; the page says so in one line. *(Claude's call.)*
  - Ties within a role (common on the small-world and random networks, where coreness is nearly flat): pick uniformly among the tied dots with the run's seed. Edge = min coreness, then min degree. The report therefore averages over the tied dots; if roles collapse on a structure, the report and the page text say so instead of hiding the buttons. *(Claude's call.)*
- **Reach curve:** share of dots reached over rounds. The current run is drawn solid and earlier runs stay as faint lines, labelled by structure, p, θ and seed, so comparisons appear across switches. A reset button clears them.
- **Report** "Wann verbreitet sich eine Idee?" / "When does an idea spread?": headless runs across structure × p × θ × seed role, many seeds each. Final reach (mean and spread) against p, one panel per θ. It tests the expected crossover (scale-free leads at θ = 1, clustered structures lead at θ = 2).
- **If the runs do not show the crossover**, the report says what came out, a null result included. The four networks stay as they are (same dots as the structures page); no tuning until the effect appears. Therefore an exploratory sim run comes before any page or report text. *(Claude's call, from the project rule that findings come from headless runs.)*
- Texts for page and report in `content/*.{de,en}.toml` and `analysis/` (DE and EN together).

## Non-goals

- Recovery or reinfection models such as SIS, and timing models.
- Weighted ties, influence maximisation algorithms, and user-built networks.
- More than the four structures.

## Anti-goals

- The page measures or states a finding the report has not established. The app is for watching; numbers on the page are live facts about this run only.
- A page that is fiddly on a phone. Tapping a dot must work on a phone-sized network.

## Constraints

- Rust model in `src/` (new `src/spread.rs`) as a plain loop over the graph, like `src/structures.rs`; no krABMaga schedule, because a cascade needs none and a plain loop reproduces the same run from a seed headless and in wasm *(Claude's call)*. Tested first in `tests/`; the same code runs headless (CSV → `data/`) and in wasm (`webcore/`).
- Rust only in Docker. Reports in R/Quarto via `analysis/R/spread.R` plus empty labelled chunks in the `.qmd` files; `tests/reports.rs` covers the anchors.
- Tests first. No commit without Jens's go. Publish only via `make publish`.

## Approaches

1. **A new page with one large network** (chosen). Switches sit on top, the network in the middle and the reach curve below. There is room to tap a dot, and the comparison comes from the curves.
2. Add a spreading mode to the structures page cards. Rejected: four small networks stacked on a phone make tapping a seed fiddly, and the page is already full.
3. A tour chapter only. Rejected: there is no room to try things out.

## Page sketch

```
[Zufall] [Kleine Welt] [Skalenfrei] [Hierarchisch]
Ansteckungskraft  ●────────── 20 %
Braucht Bekannte  (1) (2) (3)
Start: Punkt antippen · [Größter Hub] [Kern] [Rand] [Zufall]
            ( large network, dots colour as they adopt )
erreicht ▲  ── this run   ┄┄ earlier runs
         └──────────────────▶ Runden
```

## Model (exact)

- State per dot: `heard` (number of distinct neighbours that told it) and `adopted_at` (round or none).
- Round 0: the seed set adopts.
- Each round, every dot that adopted in the previous round tells each neighbour that has not adopted, once. Each telling succeeds with probability p and adds 1 to `heard`. A dot adopts when `heard ≥ θ`.
- The run stops when a round adopts nobody. Output: adopters per round.
- Seeded with a u64 seed. The same seed gives the same run, headless and in wasm.

## Left to the builder

- URL scheme (e.g. `/de/spreading/small-world/`) and whether p, θ and seed go into the hash.
- Colours, and how adopters and "heard but not convinced" dots are drawn. Reuse NetworkView.
- The exact p grid and seed count for the report; it must be enough to separate the curves.
- Whether the role buttons use the structures page's seed per network.
- A header link and a structures-page link to the new page.

## Revision 1 (2026-12-19, after the first sweep)

The first sweep found three problems:
- Complex contagion (θ = 2) favoured the clustered networks only at p = 100 %. The cause is the rule that each adopter tells each neighbour only once.
- Core and hub were the same dot on all four networks (in the BA network every dot is in the 3-core).
- "Dot plus all its neighbours" seeded 341 of 625 dots at the hierarchical hub.

Jens's goal, in his words: simulate for himself **where to place ideas or products so they spread, and which characteristics they need**. He knows the networks are idealised.

The revised design replaces the matching parts above:
- **Three product characteristics** are the controls:
  - **p, contagion strength:** the chance that one conversation convinces. A slider from 1 % to 100 %.
  - **θ, need for persuasion:** how many distinct friends must use it before you join. Choices 1, 2 and 3.
  - **d, conversation length:** for how many rounds after adopting someone keeps talking about it. Choices 1 to 5; d = 1 is the old tell-once rule.
- **Model:** an adopter is active in the d rounds after its adoption round. In each active round it tells each non-adopted neighbour; a telling succeeds with probability p. `heard` counts *distinct* neighbours who succeeded at least once. A dot adopts when `heard ≥ θ`. The run stops when no dot is active any more.
- **Seed set:** the chosen dot plus up to 6 of its neighbours, picked uniformly with the run seed (all of them if it has 6 or fewer). Every role starts from at most 7 dots, so the comparison shows *where* a dot sits, not how big its seed set is.
- **Roles:** hub (max degree), edge (min coreness, then min degree) and random. Core is dropped, because it coincides with the hub on all four structures. Tie rule unchanged.
- **Report and page:** they describe what the runs show for p × θ × d, including where the clustered networks win and where they do not.

Later idea (Jens, not in scope): let the viewer build a hybrid network, for example Holme–Kim or popularity × similarity, and experiment with it.
