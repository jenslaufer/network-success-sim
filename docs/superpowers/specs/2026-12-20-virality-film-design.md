# A film about virality – design

Status: agreed in conversation with Jens on 2026-12-20 (approach B). Waits for his approval of this document.

## Intent

Jens asked for a film about virality. Each scenario in it should come from the simulation and teach something real. The first viewer is Jens himself; the film should still explain virality to anyone. It covers both sides: what the model shows, and where reality looks different, from published studies.

The film explains how virality works. It is not a "how to go viral" guide. Each scene runs one experiment: change one thing, watch the outcome change, and state the insight in one sentence.

## Goals

- A new page `/de/film/` and `/en/film/` in network-success-sim (volume 1). It plays about 9 scenes in sequence, about 4–5 minutes in total. The viewer can pause, go back and skip. The model runs live in the browser from the same wasm `webcore` as the spreading page.
- **Voice-over with Piper** (local open-source TTS in Docker, offline, free; chosen by Jens 2026-12-20). German voice `de_DE-thorsten-high` (CC0); an English voice of the builder's choice with a licence that allows publishing (record it in the README). Each scene has a narration text; captions show exactly that text. A scene lasts as long as its audio plus a short pause. `make voice` renders one audio file per scene and language into `web/film/audio/` (published, small Opus/MP3 files); pinned Piper and voice versions, voice files hash-checked like `make data`.
- **Live page:** browsers play sound only after a click, so the page starts with a "▶ Film starten" / "▶ Play film" button and has a mute toggle. Muted, the film runs on the same timings.
- **A 16:9 stage**, designed for 1920×1080 and scaled down to fit. No controls in the picture while it plays; a thin control bar appears on hover or tap and hides itself.
- **Fixed seeds per scene**, so every viewing and every recording shows the same runs.
- **`make film`** records both languages to MP4 with a headless browser in Docker (Playwright image, ffmpeg) into `film/` (git-ignored). The MP4 is not part of `web/` and is not published. *(Claude's call: a 1080p file of several MB would bloat the public site repo. Jens can upload it where he wants.)*
- **Prerendered HTML per URL**, following the project rule. The static page holds the full transcript: every scene's title, captions and sources. Crawlers and readers without JavaScript get the film's content as text.
- **Links to the film:** from the spreading page ("Als Film ansehen" / "Watch as a film") and from the header nav next to "Ausbreitung".
- DE and EN change together, as everywhere in the project.

## Scenes (draft order; the builder may merge or reorder once the runs are in)

Each model scene states its setting on screen: structure, start, p, θ, d.

1. **Hook: same idea, two fates.** Two runs side by side that differ in one setting. One reaches most of the network; the other dies after a few dots.
2. **The tipping point.** θ = 1. Raise p in small steps across the critical value. Below it the idea dies out; above it, it suddenly reaches a large share. The reach-vs-p curve from the report appears next to the network.
3. **Hubs lower the bar.** The same weak idea in a random network and in a scale-free one. With hubs it already spreads at a lower p (Pastor-Satorras & Vespignani 2001; in finite networks a lower threshold, not zero).
4. **Duration beats strength.** Three rounds at 10 % carry further than one round at 20 %, in every network (report finding).
5. **Luck.** The same settings, 50 runs with different seeds, shown as a strip of outcomes or a histogram. Most runs stay small and a few explode. Success is not predictable from the product alone. Reality card: Salganik, Dodds & Watts 2006 (MusicLab): the same songs ranked very differently across independent worlds.
6. **Complex contagion.** θ = 2 and θ = 3. Word of mouth collapses: the random network never spreads at θ = 2. Clustering, or a hub in a scale-free market, rescues it (report finding). Reality card: Centola 2010.
7. **Broadcast or chain.** Two runs that reach about the same number of dots. One spreads from a hub in one big step (a broadcast): a flat, star-shaped tree. The other spreads person to person: a deep chain. The film draws the two "who told whom" trees and their structural virality. Reality card: Goel, Anderson, Hofman & Watts 2016. Most large online cascades are broadcast-like, and true chains are rare. A further card: Goel, Watts & Goldstein 2012, most cascades stop after one step.
8. **Novelty travels.** Reality card: Vosoughi, Roy & Aral 2018. False news spread farther, faster and deeper than true news; the authors link this to novelty. Back in the model this means a higher p, so scene 2's curve explains the effect.
9. **What remains.** Three or four sentences that sum up the film, then links to the spreading page (to try it yourself) and the report.

## Model changes

- `cascade` records, for each adopter, the neighbour whose successful telling completed its adoption (the `theta`-th distinct teller). Seeds have no parent. This yields the "who told whom" tree.
- Add **structural virality**: the mean shortest-path distance between all pairs of nodes in one adoption tree (Goel et al. 2016, Wiener index ÷ pairs). With several seeds, compute it per seed tree, or join the seeds under a virtual root. **The builder decides which and documents it.** It is computed in Rust and tested on a star (value just under 2) and a path (≈ n/3).
- `webcore` exposes the parents with the spread result, so the film can draw the tree.
- **Single-dot start (new option, θ = 1 only).** Today every run starts from the dot plus up to six neighbours. With that start, every tree begins as a star, and broadcast versus chain cannot be told apart. `cascade` callers get a seed mode: `neighbourhood` (today's rule, the default) or `dot` (the dot alone, allowed only at θ = 1). Scenes 2, 3, 4, 5 and 7 and the two new report sections use `dot`. Scene 6 keeps `neighbourhood`, because θ ≥ 2 needs it. Structural virality is computed on the single tree rooted at the dot. *(Claude's call.)*
- **Broadcast versus chain in the model.** No new contagion mechanism. A broadcast is a single-dot start at the scale-free hub with low p and d = 1: the hub's many neighbours give one wide step. A chain is a start at the edge, or in the small world, with higher p and longer d. The report compares structural virality between runs of similar reach. If the model shows no clear contrast, scene 7 says so ("our model can't produce a real broadcast: its biggest hub knows only a few dozen people; on Twitter one account reaches millions") and shows the Goel et al. finding as a reality card. That honest gap teaches something too. *(Claude's call.)*
- **Batch call for the luck scene.** `webcore` gets `spread_reaches(kind, net_seed, dot, p, theta, d, mode, seeds: [u32]) -> [f64]`, which returns only the reaches. Scene 5 shows exactly the seeds and outcomes of the report's luck runs: same seeds, same numbers, and a test compares one of them with the CSV. *(Claude's call.)*

## Numbers and findings

- Every number and claim in a model scene comes from headless runs and the report, never from the app (project rule). Extend `analysis/spread.qmd` (DE and EN) with two sections:
  - "Glück" / "Luck": the outcome distribution over seeds for fixed settings;
  - "Sender oder Kette" / "Broadcast or chain": structural virality against reach.

  The film's scene settings are chosen from these runs. If a planned effect does not show (for example, no clean tipping point at N = 625), the scene says what did come out or is cut. No tuning until it appears.
- Film texts live in `content/film.{de,en}.toml`: per scene a title, captions, the model setting (or the reality chart data), the source and the duration. Rounded numbers are typed by hand, as in `spread.*.toml`. Add a comment there that they mirror the report.
- **Reality cards** show the papers' own numbers as small charts or a single big figure, each with author, year and venue on screen. Before a paper enters `analysis/references.bib` or the film, resolve its DOI at doi.org and take each number from the paper or its abstract, never from memory. Candidates (from memory, unverified):
  - Goel et al. 2016, *Management Science*;
  - Goel, Watts & Goldstein 2012, ACM EC;
  - Vosoughi et al. 2018, *Science*;
  - Salganik et al. 2006, *Science*;
  - Centola 2010 (already cited).

  If a number cannot be verified, the card drops it.

## Non-goals

- Music, a cloud voice service, or a video editor.
- New network structures, new contagion models (SIS, SIR with recovery), or real datasets.
- Advice on how to go viral.
- Publishing the MP4 on the site, or uploading it to YouTube and similar platforms.

## Anti-goals (failure even if it works)

- A film that claims more than the runs or papers show, or contradicts the report.
- Hype tone ("the secret of going viral"). The tone is the report's: plain and exact.
- Reality cards that read as if the model reproduced them. The film always says which it is: "in the model" or "measured on Twitter".
- Scenes that only look nice and teach nothing. Each scene ends with one insight sentence.

## Constraints

- Rust only in Docker; `make test`, `make sim`, `make report` as today. Tests first. No commits, pushes or `make publish` without Jens's go.
- The film page passes `check-site.mjs`: no third-party loads, and the legal links are present.
- Rendering stays within the existing stack (Vue, d3-force, Observable Plot); no new dependency unless the recording needs one (Playwright lives only in the Docker image).
- The same four networks and seeds as the spreading page (`src/structures.rs`, N = 625).

## Approaches considered

- **A. Screen recording of the spreading page.** Cheap and authentic, but controls are in the picture, the app sets the pace, and the reality scenes feel tacked on.
- **B. A film mode in the app (chosen by Jens).** The same model, scripted scenes, a clean stage. It is recorded to MP4 and lives on as an interactive page.
- **C. Offline-rendered frames (R/Python + ffmpeg).** Full visual control, but drawing code duplicated and no interactive page.

## Decided after the builder check (Claude's calls)

- **Order of work:** Rust (parents, single-dot start, structural virality, batch call), then `make sim`, then the report sections, then scene settings and texts, then the UI, then the recording. The scene settings exist only after the report.
- **Routing:** `film` is a fifth route mode in `route.js` and `prerender.js`, with its own transcript body. The header nav gets a film link on every prerendered page. Sitemap, `links.js` and `check-site.mjs` tests are updated accordingly.
- **Recording:** Playwright's real-time video at 1920×1080; it carries no sound, so `make film` muxes the per-scene audio with ffmpeg on the scene timings. The page is served by a static server inside the recording container, not by `make up`. `?record=1` hides the controls and sets `data-film-done` on the stage after the last scene. A virtual clock comes in only if the video stutters.
- **Reality cards:** papers are read via firecrawl (abstract or open full text). A number that cannot be verified drops out, and the card becomes text with the source.

## Left to the builder

- Scene timing, transitions, the exact layout of the stage and the caption typography (within the site's existing design).
- How the player advances: timed, with pause, back and skip; keyboard keys.
- How the recording knows a scene has ended (for example, a `data-film-done` attribute or a query flag `?record=1` that disables the hover controls).
- Merging or dropping scenes whose effect the runs do not show.
