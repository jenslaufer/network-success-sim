# UX spec: redesign of the web app

Status: proposal, 2026-12-12. Author: UX (agent). No product code changed.
Input for: UI designer, text writer, implementer.

## 0. Questions and evidence

**Business question (owner).** How does the app bring the science, what it found, what it means in the
real world and what people gain from it closer to people? It should look better and confuse less.

**Research questions behind this spec.**

1. What stops a first-time lay visitor from understanding what they see? (heuristic evaluation, §1)
2. What should that visitor see first, and which path leads them through the findings? (IA, §2)
3. Which controls does a watcher actually need? (control inventory, §2.4)

**Method and limits.** This is a *discount* evaluation by one evaluator:

- Nielsen's ten heuristics plus a cognitive-load lens (split attention, element count, recall load),
  with severity 0–4.
- Code read: `ui/src/App.vue`, `ui/src/components/*.vue`, `ui/src/content.js`, `src/explain.rs`,
  `content/*.toml`.
- Live screenshots of the running main build (127.0.0.1:8788), taken with the Chromium already on the
  host, headless, at 390×844 (phone) and 1440×900 (desktop): states BA grown, Understand, Maths, Five
  laws, fitness, random network mid-growth.

What it cannot tell: whether real lay visitors share these problems, which wording they understand,
and how long they stay. One evaluator finds roughly a third of the problems that 3–5 find. All severities
are hypotheses. §7 gives a five-person test to check the new structure before and after building it.

---

## 1. Heuristic evaluation of the current UI

Line numbers refer to the `redesign` branch at `dcb73d8`.

### 1.1 Overview (prioritized)

| # | Problem | Heuristic | Where | Sev. |
|---|---|---|---|---|
| P1 | 14 controls before the first explanation; on a phone the first screen holds none of the answer | 8 Minimalist design, cognitive load | `App.vue:101–130`, `App.vue:144–149`, `ExplainPanel.vue:32–46` | 4 |
| P2 | Nothing shows *why* the network becomes unequal; growth is over in ~20 s, and the end state looks disabled | 1 Visibility of status, 2 Match with real world | `App.vue:18`, `App.vue:110–117`, `content.js:5` | 4 |
| P3 | Text and picture are disconnected: the text names "the biggest hub, arrived as number 1", the picture does not mark it | Cognitive load (split attention), 6 Recognition over recall | `NetworkView.vue:83–117`, `ExplainPanel.vue:48–54` | 3 |
| P4 | Comparing models depends on memory: switching restarts and discards the previous result | 6 Recognition over recall | `App.vue:83` | 3 |
| P5 | The "so what" for people sits in a second-rank tab, as a 2,600 px wall of text, with roadmap language | 8, 2 | `App.vue:145–149`, `LawsPanel.vue:16–32`, `content.js:43,80` | 3 |
| P6 | Jargon and shifting names (model names, menu entries that change with depth, "Measures" twice) | 2 Match, 4 Consistency | `content.js:53–58,70,72`, `ExplainPanel.vue:21` | 3 |
| P7 | The network swallows scroll gestures on 60 % of the phone screen | 3 User control, mobile ergonomics | `NetworkView.vue:141`, `App.vue:133` | 3 |
| P8 | Three depths as equal tabs; going deeper *replaces* the everyday answer instead of adding to it | 8, 6 | `ExplainPanel.vue:32–42,48–76` | 2 |
| P9 | Colour changes meaning between models without notice; size and colour both encode contacts in BA/ER | 4 Consistency | `NetworkView.vue:107`, `App.vue:135–142` | 2 |
| P10 | Speed slider without scale or purpose for a watcher | 8, 1 | `App.vue:118–121` | 2 |
| P11 | Small text and low-contrast notes on the phone | Accessibility | `LawsPanel.vue:26,32`, `App.vue:135` | 2 |
| P12 | Chart axis label overlaps a tick label at 390 px | 8 | `MetricChart.vue:28` | 1 |

### 1.2 Details (data → finding)

**P1 — Control overload before content (sev. 4).**
Data: the first screen offers 3 model tabs, Pause, New network, a speed slider, DE/EN (2), Measures/Five
laws (2), three depth tabs and a metric dropdown: 14 interactive elements. On a 390×844 phone the header
wraps into four rows (`App.vue:102` `flex-wrap`); the network takes 60 vh (`App.vue:133`); below it the
visitor sees only the two tab rows. The headline answer ("The top 5% of nodes hold 27% of all links")
starts at about y = 900, below the fold. The only explanatory sentence above the fold is the model rule
(`App.vue:129`).
Finding: the first impression is a control panel, not a question or an answer. A lay visitor must decide
before they understand (model? depth? metric?), and every choice is equally weighted.

**P2 — The mechanism is invisible, the run ends unnoticed (sev. 4).**
Data: N = 400 at 20 steps/s (`content.js:5`, `App.vue:18`) finishes in ~20 s, often before the visitor
has scrolled or read. Newcomers appear without any mark; the links of a newcomer are only highlighted on
hover (`NetworkView.vue:92–102`). At the end the main button turns grey and reads "Done"
(`App.vue:110–116`, `disabled:opacity-40`), which looks like a broken control. Replaying requires
"New network" (`App.vue:117`), whose label does not say "watch again".
Finding: the visitor sees a hairball appear, not "newcomers prefer the big ones". The core claim of the
app (the rich get richer) is asserted in text, not shown in the picture.

**P3 — Split attention between text and network (sev. 3).**
Data: everyday texts point at specific nodes ("The biggest hub … arrived as number {hub_rank}",
`content/explain.en.toml` degree fitness text; laws 1 and 3). The canvas never marks that node; the only
way to find it is to hover-hunt (`NetworkView.vue:119–125`). On the phone the text sits 900 px below the
picture, so both are never on screen together.
Finding: the user must hold the text in memory, scroll up, and search. The live numbers lose their
power because they cannot be checked against what one sees.

**P4 — Model comparison relies on recall (sev. 3).**
Data: `watch(model, restart)` (`App.vue:83`) throws the previous network and its numbers away. The random
network matters only as a contrast ("this is what the world would look like if nobody favoured the
known"), but the BA number it contrasts with is gone. The ER rule text assumes the visitor knows "the BA
network" (`content.js:56`).
Finding: the null-model argument, the strongest scientific move in the app, needs the visitor to remember
"27 %" across a restart and a 20-second wait.

**P5 — Implications are hidden and long (sev. 3).**
Data: "Five laws" is the second of two tabs (`App.vue:145–149`). On the phone the view is ~2,600 px tall
(screenshot `m-laws-full`). Laws 4 and 5 both end in the same grey note: "Not in this network model … It
is planned as the next step." (`content.js:43,80`, `LawsPanel.vue:32`), roadmap language aimed at the
developer, not the visitor. The intro says "switch the model above" (`content.js:77`); on the phone
"above" is 1,000 px up. Everyday texts mix the observation and the real-world meaning in one 50–95-word
block; only some end in something a person can *do* (friendship paradox: yes; degree BA: no).
Finding: the part the owner cares most about (what it means for people) is the hardest to reach and
the least scannable.

**P6 — Jargon and inconsistent naming (sev. 3).**
Data: the first model tab is "Barabási–Albert", the third "Fitness" (`content.js:53–58`): names of
papers, not ideas. The metric menu shows questions at Everyday and technical labels at Understand/Maths
(`ExplainPanel.vue:21`), so the same entry has two names. In English "Measures" names both the view tab
and the definition label (`content.js:70,72`). The legend says "nodes · edges" (`App.vue:136`), the
texts say "contacts", "links", "nodes", "hubs", "stars" interchangeably (German: Knoten 36×, Hubs 27×,
Kontakte 17×, Kanten 11×, Verbindungen 11×, Stars 5× in `explain.de.toml`).
Finding: a lay visitor has to learn a vocabulary before reading, and cannot tell whether "node",
"contact" and "dot" are the same thing.

**P7 — Scroll trap on the phone (sev. 3).**
Data: the canvas container sets `touch-none` (`NetworkView.vue:141`) on a 60 vh area (`App.vue:133`). A
swipe up on the network does nothing; the visitor must find the 160 px header or the legend strip to
scroll. A tap selects a node; the tooltip stays until the next tap elsewhere.
Finding: on the main device the visitor feels stuck on the first screen. This compounds P1.

**P8 — Depth tabs replace instead of add (sev. 2).**
Data: Everyday, Understand and Maths are three equal tabs (`ExplainPanel.vue:32–42`); each shows a
different block (`48–54`, `56–66`, `68–76`). Switching to Understand removes the everyday headline and
its real-world paragraph. The chart appears in both Understand and Maths.
Finding: depth is modelled as three separate audiences, but one person reads deeper step by step. The
"Maths" tab has the same visual weight as "Everyday", which invites lay visitors into TeX they will not
read.

**P9 — Visual encoding inconsistent (sev. 2).**
Data: shade = log contacts in BA/ER, shade = fitness in the fitness model (`NetworkView.vue:107`); size =
contacts always. The legend swaps silently (`App.vue:139`). The same orange marks the hovered node's
links and the theory curve (`NetworkView.vue:94`, `MetricChart.vue:10`).
Finding: in BA/ER the shade adds nothing (size already shows contacts); when it changes meaning in the
fitness model, the visitor has no cue. Orange means two different things.

**P10 — Speed slider (sev. 2).** A 96 px range from 2 to 200 steps/s, no value shown
(`App.vue:118–121`). A watcher has no reason to tune steps per second; what they need is "slow enough to
see it happen" at the start and "not boring" later.

**P11 — Legibility on the phone (sev. 2).** Law texts and the "In this model" boxes use `text-sm`
(14 px) (`LawsPanel.vue:26,28`); the legend is `text-xs` (12 px) (`App.vue:135`); the pending note is
stone-500 on stone-100 (≈ 4.3:1, below WCAG AA for small text) (`LawsPanel.vue:32`). The canvas has no
text alternative.

**P12 — Chart label collision (sev. 1).** At 390 px the x label "Degree k" overlaps the tick "10"
(`labelAnchor: 'center'`, `MetricChart.vue:28`).

### 1.3 What works and must survive

- The network grows live and starts on its own: no "Start" barrier.
- Live numbers inside sentences ("The top 5% hold 27%") are the best idea in the app. Keep them.
- Everyday menu entries are questions ("Who connects the others?"): a good lay entry point.
- Text system: one TOML per language, tests that both languages use the same live numbers.
- Theory vs. simulation in the chart, and the link to the reports for the full derivation.

---

## 2. New information architecture and flow

### 2.1 Insight → design principle

| Finding | Insight (why it matters) | Design principle |
|---|---|---|
| P1, P5, P8 | Lay visitors come with *one* question ("why do so few get so much?"), not with a choice of model × metric × depth. | **Lead with a story, offer exploration second.** One question per screen. |
| P2, P3 | Understanding comes from seeing the rule act, then naming it. | **Show, then say.** The picture marks what the sentence claims. |
| P4 | The finding is a contrast (rule vs. chance), and contrasts need both sides visible. | **Keep the last result of each model on screen** when the model changes. |
| P5 | The value for people is the takeaway, not the metric. | **Every screen ends with "What it means for you".** |
| P6, P9 | Every new word or colour costs attention. | **One vocabulary, one colour meaning.** |

### 2.2 Two modes, one screen layout

The app has two modes that share one layout (network + card):

1. **Tour** (default on first visit): six chapters, linear, Back/Next. Each chapter = one question, one
   model, one live number, one highlighted thing in the network, one takeaway. The app sets model and
   metric; the visitor only reads, watches, and taps Next.
2. **Explore**: the same card, but the visitor picks the rule (3) and the question (6).

Switch: a two-item toggle in the header ("Tour · Explore"). The last chapter of the tour ends with
"Explore on your own". Remember the mode in `localStorage`; a returning visitor who left in Explore
lands in Explore. A URL hash (`#tour/3`, `#explore/ba/distance`) makes states linkable and
lets the browser Back button work (no router needed; `hashchange`).

### 2.3 Tour: the six chapters

| # | Title (EN draft) | Rule (model) | Question (metric) | Network marks | Laws | Restart? |
|---|---|---|---|---|---|---|
| 1 | A few get almost everything | Rich get richer (ba) | Who has the most contacts? (degree) | newest dot + its links while growing; then the top 5 % | 1 | yes (on load) |
| 2 | Is it just chance? | Pure chance (er) | same (degree) | top 5 % | — | yes |
| 3 | Does quality count? | Quality + timing (fitness) | same (degree) | biggest hub, with a pinned label "arrived no. 4 · quality 0.94" | 2, 3 | yes |
| 4 | Who holds it all together? | Quality + timing (kept) | Who connects the others? (betweenness) | biggest hubs (top 5 %) | — | no |
| 5 | Your friends have more friends | Quality + timing (kept) | Do my friends have more friends? (neighbour) | top 5 % | — | no |
| 6 | What you can take from it | (kept) | — (laws summary) | none | 1–5 | no |

Reasoning for the order: phenomenon (1) → is it real or luck? null model (2) → does merit count? (3) →
consequences in the most realistic of the three networks, without another wait (4, 5) → what to do (6).
Chapters 4 and 5 keep the fitness network of chapter 3 so the visitor recognises "their" network.

Distance, clustering and k-core stay in Explore. Clustering's point ("the model explains stars, not
cliques") is an honest limitation; chapter 6 names it in one sentence.

**Chapter 6 (laws summary)** replaces the "Five laws" tab: five short cards, each with the law title,
one sentence, and a takeaway. Laws 1–3 get a "seen in chapter 1 / 3" back-link. Laws 4 and 5 get the
neutral label "From the book. This simulation does not show it." (no roadmap). The TeX formulas move
behind the depth disclosure (§2.5).

### 2.4 Control inventory

| Today | New | Where |
|---|---|---|
| Model tabs BA / Random / Fitness | **Tour:** gone (chapter sets it). **Explore:** stays, renamed "Rich get richer · Pure chance · Quality + timing" | Explore card, top |
| Pause / Resume / Done | **One button on the network**: Pause ↔ Play while growing; "Watch again" when complete | Overlay, bottom-left of network |
| New network (new seed) | **Merged** into "Watch again" (always a new seed). The text says "different luck, same rule" | same button |
| Speed slider | **Removed.** Automatic pacing (§2.6) | — |
| DE / EN | Stays, smaller: one button showing the *other* language ("DE" when in English) | Header right |
| Measures / Five laws | **Removed.** Laws become tour chapter 6 and a link in Explore | — |
| Metric dropdown | **Tour:** gone. **Explore:** six question chips (visible list, no `<select>`) | Explore card |
| Everyday / Understand / Maths tabs | **Replaced** by two nested disclosures: "Show the chart" ▸ "The maths" | Bottom of every card |
| — | Back / Next + step dots (tour only) | Fixed bottom bar on phone, card bottom on desktop |
| — | Tour / Explore toggle | Header |

Count on first screen (phone, tour chapter 1): Play/Pause, Next, language, Tour/Explore = **5 targets**
(today: 14). Explore adds 3 rule chips + 6 question chips, but they arrive after the visitor understood
the picture.

### 2.5 The three depths as one ladder

Depth is additive, not a tab:

```
Everyday   always visible     headline with live number, bar, 2 short paragraphs, takeaway
  ▸ Show the chart            = today's Understand: chart, summary, "measures", "how to read", model text
      ▸ The maths             = today's Maths: formulas, live estimates, report link
```

- Collapsed by default. Open state persists across chapters and questions (whoever opened the chart
  wants it next time too), stored in `localStorage`.
- The chart appears once (inside "Show the chart"); "The maths" sits below it and reuses it.
- Labels from the visitor's view: "Show the chart" / "Diagramm zeigen", "The maths" / "Die Mathematik".
  The old names Everyday/Understand/Maths disappear from the UI. The TOML keys stay.
- In chapter 6, each law's formula sits under "The maths".

### 2.6 What the first ten seconds look like

| Time | What happens | Why |
|---|---|---|
| 0 s | Header: title + promise ("Why do a few get almost everything? Watch."). Network area with 3 dots. Card shows chapter 1 title and a one-line instruction: "Each new dot links to two others. Watch which ones it picks." | One question, one instruction |
| 0–10 s | Growth is slow (≈ 3 newcomers/s). Each newcomer is drawn in the accent colour with its two links for ~0.6 s, then fades to normal. Big dots visibly collect accent links. | The rule becomes visible (P2) |
| 10–20 s | Pace ramps to ≈ 40/s. The headline number counts up live: "The top 5 % hold 27 % of all links." | Momentum without a slider |
| ~20 s | Growth ends. The top 5 % stay outlined; a pinned label marks the biggest hub ("arrived no. 1"). Button turns into "Watch again". Next pulses once. | Clear end state, next action |

Pacing rule (replaces `speed`): steps per second as a function of progress `p` = edges drawn / final
edge count (same for all models, as ER matches BA's edge count): 3/s for `p < 0.08`, linear ramp to 40/s
up to `p = 0.3`, then 40/s. With N = 400 a run lasts ~20 s. The random network uses the same curve; its
"newest" mark is the newest link, not a node. `prefers-reduced-motion`: skip the newest-mark animation
and the camera easing; growth itself still runs.

### 2.7 Model comparison

Comparison happens by sequence, with memory held by the app, not the visitor:

- When a run completes, store its filled `compare` line (§4.2) for the current question, per rule,
  in memory (session only).
- The card shows a **compare strip** under the headline once at least one other rule has a stored
  value:

```
  Rich get richer   ████████░░  27 %
  Pure chance       ███░░░░░░░   9 %   ← now
```

- The strip carries a fixed caption: "One run each, 400 dots. The reports measure 100,000." That keeps
  the "watching, not measuring" rule honest. No averaging across runs, no export, no table of seeds.
- In the tour the strip appears from chapter 2 on, because chapter 1 filled it. In Explore it appears
  after the second rule has completed.

Side-by-side networks were considered and rejected: two force layouts on a 390 px screen make both
too small to see hubs, and it adds a mode.

### 2.8 Node detail on tap

Keep the tooltip (tap/hover). Change the wording to everyday terms: "Dot 37 · arrived as no. 37 ·
12 contacts · quality 0.81" (quality only in that rule). On the phone, show it as a small pill pinned
to the top of the network area, not beside the finger, and dismiss on the next tap or after 4 s.

### 2.9 Navigation and state summary

```
first visit ──► Tour 1 ─► 2 ─► 3 ─► 4 ─► 5 ─► 6 ──► Explore
                 ▲                                     │
                 └──────── header: Tour ◄──────────────┘
Explore: rule × question (3 × 6), depth ladder, compare strip, link "The five laws" → Tour 6
```

- Next during growth: allowed. If the next chapter keeps the model, growth continues; otherwise it
  restarts with the next rule.
- Back to a chapter with another rule restarts that rule's growth (cheap, 20 s, and re-watching is the
  point).

---

## 3. Wireframes

Legend: `[ ]` button, `( )` chip, `▸` disclosure, `●` dot, `◉` highlighted dot, `═` bar.

### 3.1 Phone, tour chapter 1, first ten seconds (390 × 844)

```
┌──────────────────────────────────────┐
│ Why so few get so much     Tour▾  DE │  header 48 px (title, mode, language)
├──────────────────────────────────────┤
│                                      │
│              ●                       │
│         ●────◉══════●                │  network, sticky, 42 svh
│              ║   newest dot +        │  accent = newcomer and its links
│          ●───●   its 2 links         │
│                                      │
│ [❚❚]                   12 dots       │  play/pause overlay; counter
├──────────────────────────────────────┤
│ 1 / 6                                │
│ A few get almost everything          │  title ≤ 6 words
│ Each new dot links to two others.    │
│ Watch which ones it picks.           │  lead ≤ 25 words
│                                      │
│ The top 5 % hold 18 % of all links.  │  live headline (counts up)
│ ═════════░░░░░░░░░░░░░░░░░░░░░░      │
├──────────────────────────────────────┤
│  [ ‹ ]      ● ○ ○ ○ ○ ○      [Next ›]│  fixed bottom bar, 64 px, thumb zone
└──────────────────────────────────────┘
```

### 3.2 Phone, chapter 1 complete, card scrolled

```
┌──────────────────────────────────────┐
│ Why so few get so much     Tour▾  DE │
├──────────────────────────────────────┤
│        ◉ ← "biggest: arrived no. 1"  │  pinned label on the hub
│     ●  ◉   ●    ◉       ●            │  top 5 % outlined
│  ●   ●   ●   ●    ●  ●     ●         │
│ [↻ Watch again]        400 dots      │
├──────────────────────────────────────┤
│ The top 5 % hold 27 % of all links.  │
│ ═════════════░░░░░░░░░░░░░░░░░░      │
│                                      │
│ Whoever arrives early and already    │  what you see (≤ 35 words)
│ has many contacts gets most new ones.│
│                                      │
│ Followers, citations, links on the   │  where in life (≤ 30 words)
│ web grow the same way.               │
│ ┌──────────────────────────────────┐ │
│ │ WHAT IT MEANS FOR YOU            │ │  takeaway box (≤ 30 words)
│ │ A small head start grows on its  │ │
│ │ own. Being early can beat being  │ │
│ │ better.                          │ │
│ └──────────────────────────────────┘ │
│ Law 1 of Barabási's five  ›          │  link to chapter 6, law 1
│ ▸ Show the chart                     │
├──────────────────────────────────────┤
│  [ ‹ ]      ● ○ ○ ○ ○ ○      [Next ›]│
└──────────────────────────────────────┘
```

### 3.3 Phone, chapter 2 (pure chance) with compare strip

```
┌──────────────────────────────────────┐
│ Why so few get so much     Tour▾  DE │
├──────────────────────────────────────┤
│  ●  ●   ●  ●   ●  ●   ●  ●  ●   ●    │  all dots present from the start,
│    ●──●   ●   ●══●   ●   ●  ●   ●    │  newest link in accent
│  ●   ●  ●   ●   ●  ●   ●   ●  ●      │
│ [❚❚]                   322 links     │
├──────────────────────────────────────┤
│ 2 / 6   Is it just chance?           │
│ Same dots, same number of links.     │
│ But every link falls at random.      │
│                                      │
│ The top 5 % hold 9 % of all links.   │
│  Rich get richer ████████░░ 27 %     │  compare strip
│  Pure chance     ███░░░░░░░  9 %  ←  │
│  One run each, 400 dots.             │  fixed caption
├──────────────────────────────────────┤
│  [ ‹ ]      ● ● ○ ○ ○ ○      [Next ›]│
└──────────────────────────────────────┘
```

### 3.4 Phone, chapter 3 with the chart open

```
├──────────────────────────────────────┤
│ The top 5 % hold 35 % of all links.  │
│  Rich get richer ████████░░ 27 %     │
│  Pure chance     ███░░░░░░░  9 %     │
│  Quality+timing  ██████████ 35 %  ←  │
│ …everyday text, takeaway…            │
│ ▾ Show the chart                     │
│   ┌────────────────────────────────┐ │
│   │ share ≥ k                      │ │  chart full width, 220 px
│   │ ●●●·..                         │ │
│   │      ··..___                   │ │
│   │              contacts k        │ │
│   └────────────────────────────────┘ │
│   ● this run   ── theory            │
│   What it measures: …               │
│   How to read it: …                 │
│   ▸ The maths                        │
├──────────────────────────────────────┤
```

### 3.5 Phone, chapter 6 (five laws)

```
├──────────────────────────────────────┤
│ 6 / 6   What you can take from it    │
│ Barabási's five laws of success      │
│ (The Formula, 2018).                 │
│ ┌──────────────────────────────────┐ │
│ │ 1  When quality is hard to       │ │
│ │    measure, the network decides. │ │  short title (≤ 12 words)
│ │    You saw it: chapter 1 ›       │ │
│ │    → Make your work visible      │ │  takeaway (≤ 20 words)
│ │    where people already look.    │ │
│ └──────────────────────────────────┘ │
│ ┌ 2 … ┐ ┌ 3 … ┐                      │
│ ┌──────────────────────────────────┐ │
│ │ 4  One person gets the credit…   │ │
│ │    From the book. Not shown in   │ │  neutral, no roadmap
│ │    this simulation.              │ │
│ └──────────────────────────────────┘ │
│ What the model leaves out: circles   │  one-sentence limitation
│ of friends (see "Explore").          │
│ [ Explore on your own › ]            │
│ Full reports (100,000 dots) ›        │
├──────────────────────────────────────┤
│  [ ‹ ]      ● ● ● ● ● ●              │
└──────────────────────────────────────┘
```

### 3.6 Phone, Explore

```
┌──────────────────────────────────────┐
│ Why so few get so much  Explore▾  DE │
├──────────────────────────────────────┤
│            network (42 svh)          │
│ [↻ Watch again]        400 dots      │
├──────────────────────────────────────┤
│ Rule                                 │
│ (Rich get richer)(Pure chance)       │  3 chips, wrap to 2 lines
│ (Quality + timing)                   │
│ Question                             │
│ (Who has the most contacts?)         │  6 chips, horizontal scroll
│ (How far is everyone?) (Do my …) ›   │  with fade edge, or 2-col grid
│ ─────────────────────────────────    │
│ headline · bar · compare strip       │
│ everyday text · takeaway             │
│ ▸ Show the chart                     │
│ The five laws ›                      │
└──────────────────────────────────────┘
```

No bottom bar in Explore; the card scrolls under the sticky network.

### 3.7 Desktop, tour (1440 × 900)

```
┌────────────────────────────────────────────────────────────────────────────────────────────┐
│ Why so few get so much                                            ( Tour | Explore )   DE  │
├──────────────────────────────────────────────────────────┬─────────────────────────────────┤
│                                                          │ 1 / 6                           │
│                          ◉ "biggest: arrived no. 1"      │ A few get almost everything     │
│                 ●    ●  ◉      ●                         │ Each new dot links to two       │
│           ●   ●    ◉════●   ●     ●                      │ others. Watch which ones it     │
│              ●   ●   ║   ●   ●                           │ picks.                          │
│          ●     ●    ●    ●      ●                        │                                 │
│                                                          │ The top 5 % hold 27 % of all    │
│                                                          │ links.                          │
│                                                          │ ═════════════░░░░░░░░░░░        │
│                                                          │ What you see … (≤ 35 words)     │
│                                                          │ Where in life … (≤ 30 words)    │
│                                                          │ ┌ WHAT IT MEANS FOR YOU ──────┐ │
│                                                          │ │ …                           │ │
│                                                          │ └─────────────────────────────┘ │
│ [↻ Watch again]   size = contacts        400 dots        │ ▸ Show the chart                │
│                                                          │ [ ‹ Back ]  ●○○○○○  [ Next › ]  │
└──────────────────────────────────────────────────────────┴─────────────────────────────────┘
                     network: flex-1                          card: 420–460 px, own scroll
```

Back/Next sit at the bottom of the card column (sticky inside it). Arrow keys ← → move chapters.

### 3.8 Desktop, Explore

Same frame. The card column starts with the rule chips (one row) and the six questions as a vertical
list (all visible, the current one marked). Below: headline, compare strip, text, takeaway, depth
ladder.

---

## 4. Constraints

### 4.1 For the UI designer

Layout and touch

- Mobile first, 360–430 px. Network sticky at the top, 40–45 `svh` (not `vh`: phone toolbars). Card
  scrolls beneath it. Header ≤ 48 px, one row, never wraps.
- Network container: `touch-action: pan-y` instead of `touch-none` (`NetworkView.vue:141`), so a
  vertical swipe scrolls; tap still selects a dot. No pinch-zoom on the network.
- Tap targets ≥ 44 × 44 px; Next is the largest target on the screen and sits in the right thumb zone.
- At most 5 interactive elements above the fold in the tour.
- Desktop ≥ 1024 px: two columns as today; card 420–460 px; body line length 55–75 characters.

Visual encoding (one meaning per channel)

- Size = contacts, in every rule.
- Fill colour: one neutral blue in "Rich get richer" and "Pure chance"; a light → dark scale **only**
  for quality in "Quality + timing", with a legend that appears when that rule is active.
- One accent colour means "look here" (newest dot, highlighted dots, pinned label, compare-strip
  current row). The chart's theory line uses a different colour or a dashed dark grey, so accent never
  means "theory".
- Live numbers in the headline: tabular figures, so counting up does not jitter.

Type and contrast

- Body text ≥ 16 px on the phone, notes ≥ 14 px; no 12 px text except chart ticks.
- WCAG AA contrast (4.5:1) for all text, including notes and disabled states.
- KaTeX only inside "The maths" and the chart's "How to read it". Never in everyday text, headline,
  takeaway, compare strip or tour lead.

States to design

- Growing (Pause shown), paused (Play), complete ("Watch again", top 5 % outlined, hub label).
- Compare strip with 1, 2, 3 rows.
- Depth ladder closed / chart open / maths open.
- Tooltip pill on the phone.
- Laws 4–5 "not shown here" card: same card style as laws 1–3, muted, no grey box.
- Accessibility: an `aria-live="polite"` region announces the headline once at completion; the canvas
  gets `role="img"` and an `aria-label` with the headline sentence.

Out of scope for design: new models, parameters (N, m), seeds, speed, export, charts beyond the
existing six.

### 4.2 Text system: how the TOML extends

Keep `content/explain.{de,en}.toml` and `content/laws.{de,en}.toml` and their tests. Add one file pair
and a few optional fields. Every new string is a template: `{name}` placeholders and `$…$` TeX follow
the existing rules and enter `templates()` so `tests/explain.rs` checks placeholder parity and TeX
balance, and `ui/src/content.test.js` typesets them.

**New: `content/story.{de,en}.toml`** — the tour. Order = chapter order.

```toml
[[chapter]]
model = "ba"              # ba | er | fitness; same model as the previous chapter = no restart
metric = "degree"         # one of METRICS, or omitted for the laws chapter
mark = "top5"             # none | top5 | hub  (what the network outlines once complete)
laws = [1]                # optional: law numbers this chapter illustrates (back-links)
title = "A few get almost everything"
lead = "Each new dot links to two others. Watch which ones it picks."
takeaway = "A small head start grows on its own. Being early can beat being better."
```

The chapter shows `explain.<metric>.everyday` (headline, bar, model text) unchanged, framed by its own
`title`, `lead` and `takeaway`. No text is duplicated between the files. Chapter 6 has no `metric`; it
renders the laws.

Rust: `src/explain.rs` gets `struct Chapter` (fields above) and `fn story(lang) -> Vec<Chapter>`, loaded
with `include_str!` like `laws`. `webcore/src/lib.rs` exports `story(lang)` as JSON, like `laws(lang)`.

New tests in `tests/explain.rs`:

- both languages have the same number of chapters, and per chapter the same `model`, `metric`, `mark`
  and `laws` (only the words differ);
- `model` ∈ {ba, er, fitness}, `metric` ∈ `METRICS`, every law number ∈ 1..=5;
- `title`, `lead`, `takeaway` are in `all_templates`, so placeholder parity and TeX balance apply;
- no `$` in `title`, `lead`, `takeaway` (lay text has no formulas).

**Extended: `content/explain.{de,en}.toml`**, in `[<metric>.everyday]`:

| Field | Required | Content |
|---|---|---|
| `compare` | yes | Short template for one compare-strip row, ≤ 40 characters, exactly one live number, e.g. `"{top5} % of links"`, `"{avg} steps"`. The strip draws bars only for questions that have `bar` (percentages); the others show the numbers alone. |
| `takeaway` | yes, per model (`ba`/`er`/`fitness` sub-table `[<metric>.everyday.takeaway]`) | "What it means for you" in Explore, ≤ 30 words |
| `mark` | no | `none` (default) \| `top5` \| `hub`: what Explore outlines for this question |

Marks use only data the UI already has (`degrees`, `birth`, `fitness`): `hub` = highest degree, ties to
the older dot (same rule as `facts`), `top5` = top 5 % by degree. No new metric code in Rust.

`struct Everyday` gains `compare: String`, `takeaway: PerModel`, `mark: Option<String>`; `templates()`
includes `compare` and the three takeaways.

**Extended: `content/laws.{de,en}.toml`**, per `[[law]]`:

| Field | Required | Content |
|---|---|---|
| `short` | yes | Title for the card, ≤ 12 words. The full `title` (Barabási's wording) stays and moves under "The maths" with the formula |
| `takeaway` | yes | What a person can do with it, ≤ 20 words, starts with a verb |

`struct Law` gains `short: String`, `takeaway: String`; both enter `templates()`.

**Moves out of `ui/src/content.js` (`UI`)**: `lawsIntro`, `pending`, `views`, `levels`, `speed`,
`fresh`, `done`. New UI strings there: `tour`, `explore`, `next`, `back`, `again`, `play`, `pause`,
`showChart`, `maths`, `forYou`, `notShown`, `compareCaption`, `rules.{ba,er,fitness}`, `dot`, `dots`,
`arrivedNo`, `quality`, `contacts`. Model labels become rule labels: "Rich get richer · Pure chance ·
Quality + timing" / "Reiche werden reicher · Reiner Zufall · Qualität + Timing". The scientific names
(Barabási–Albert, Erdős–Rényi, Bianconi–Barabási) move into "Show the chart".

### 4.3 For the text writer

Vocabulary (everyday layer, tour, takeaways, compare strip, UI):

| Use (EN / DE) | Not (in everyday) | Note |
|---|---|---|
| dot / Punkt | node, Knoten, vertex | "Each dot is a person, a website or a paper" — once, in chapter 1 |
| link / Verbindung | edge, Kante | |
| contacts / Kontakte | degree, Grad | number of links of a dot |
| hub / Hub — "big hub" on first use | star (as a synonym) | pick one; glossed once in chapter 1 |
| quality / Qualität | fitness, Fitness, η | "fitness" appears only under "Show the chart" and "The maths" |
| rule / Regel | model | "Rich get richer", "Pure chance", "Quality + timing" |
| newcomer / Neuling | arrival, Ankunft | |

"Show the chart" and "The maths" keep the technical terms; introduce each once with its everyday twin
("degree, the number of contacts").

Length per screen (words, EN; DE may run 10 % longer):

| Element | Limit | Notes |
|---|---|---|
| Chapter `title` | ≤ 6 words | A claim or a question, no jargon |
| `lead` | ≤ 25 words | Tells the visitor where to look in the network *now* |
| Everyday `headline` | ≤ 15 words, one number | Today's neighbour headline (19 words) needs cutting |
| Everyday model text | ≤ 65 words, exactly 2 paragraphs | Today 48–93; most need cutting |
| ¶1 "what you see" | ≤ 35 words | Refers to what the network shows; contains the live number(s) |
| ¶2 "where in life" | ≤ 30 words | The example goes **here**: one concrete domain (followers, citations, vaccines, airports, supply chains) |
| `takeaway` | ≤ 30 words | Second person, starts with a verb or "You"; something a person can do or watch for; no number |
| Law `short` | ≤ 12 words | |
| Law `takeaway` | ≤ 20 words | |
| `compare` | ≤ 40 characters | |
| Card total above "Show the chart" | ≤ 150 words | Fits ~1.5 phone screens under the sticky network |

Rules:

- **Example after observation**, never before: "what you see" → "where in life" → "what it means for you".
- **Point at the picture.** ¶1 names what is marked ("The outlined dots…", "The labelled hub…"). Do not
  refer to things that are not marked.
- **Honest scope.** Takeaways are about tendencies, not guarantees ("can", "often"). No takeaway may
  claim more than the model shows; where it draws on the book rather than the simulation, say "Barabási
  argues…".
- **One number per sentence**, rounded as the facts already format them. Numbers that are only
  meaningful in the reports (18 %, 27 % attack thresholds) are labelled "in the large runs".
- **No forward references to UI positions** ("above", "on the right"): the layout differs per device.
- **No roadmap** in visitor-facing text ("planned", "next step").
- **Both languages together**, same placeholders (enforced by tests), same paragraph count.
- Reading level: short main clauses, ≤ 20 words per sentence, German without nominal style
  ("Wer früh kommt, gewinnt" not "Frühzeitiger Eintritt führt zu …").

---

## 5. Recommendations, prioritized

| Prio | Recommendation | Fixes | Impact | Effort |
|---|---|---|---|---|
| 1 | Tour with six chapters as default; Explore as second mode | P1, P5, P8 | High: first visit gets one path | M (UI + `story.toml` + Rust loader/tests) |
| 2 | Mark newcomers during growth; outline top 5 % / hub at completion; pinned hub label | P2, P3 | High: the rule becomes visible | S (canvas only) |
| 3 | Sticky network + scrolling card on the phone; `touch-action: pan-y` | P7, P3 | High on phones | S |
| 4 | Remove speed slider, auto-pacing; merge Done/New network into "Watch again" | P2, P10 | Medium | S |
| 5 | Depth ladder (disclosures) instead of tabs; chart once | P8 | Medium | S |
| 6 | Compare strip from stored completed runs | P4 | Medium–high: carries the null-model argument | S |
| 7 | Rule names, one vocabulary, text cuts to the limits in §4.3 | P6, P5 | High, but needs the writer | M (text) |
| 8 | Laws as chapter 6 with `short` + `takeaway`, neutral "not shown here" | P5 | Medium | S |
| 9 | One colour meaning; quality colour only in its rule; accent ≠ theory | P9 | Low–medium | S |
| 10 | Type size, contrast, aria, chart label | P11, P12 | Low–medium | S |

Prios 2–4 do not depend on the tour and could ship first if the tour slips.

---

## 6. Limitations of this spec

- One evaluator, no users. Severities and the chapter order are expert judgment.
- Screenshots come from headless Chromium, not a real phone: no notch, no browser toolbars, no real
  touch. P7 is derived from code (`touch-none`), not observed on a device.
- Word limits are estimates from phone viewport math (≈ 55 words per screen at 16 px under a 42 svh
  network), not from reading tests.
- The takeaways ("what it means for you") go beyond what a 400-dot simulation proves. They rest on
  Barabási's book and the reports; the writer must keep that boundary visible.
- Not evaluated: performance of two highlights plus force layout on low-end phones; German text lengths
  after cutting; the reports themselves.

---

## 7. Follow-up research (validate before and after building)

**Round 1, before building (paper/clickable prototype of §3), 5 participants.**
Recruit: lay adults, no network-science or statistics background, use their own phone; at least 2
German-speaking. Not colleagues, not panel regulars. Moderated, remote or in person, think aloud,
30 min, consent and compensation.

Tasks (no UI words in the task):

1. "Someone sent you this link. Take a minute with it and tell me what it is about." (first-impression,
   10-second test of §2.6)
2. "In your own words: why did some dots end up so big?" (comprehension of the mechanism)
3. "Could this just be bad luck for the small ones? Find out." (finds and reads the null-model
   chapter / compare strip)
4. "Does being good help? What did you find?" (chapter 3)
5. "What would you tell a friend who is starting a career or a channel?" (takeaways)
6. "Show me how the experts measure this." (finds the depth ladder)

Success criteria: ≥ 4 of 5 explain "newcomers prefer the already big" in task 2 without the word
"preferential"; ≥ 4 of 5 complete task 3 unaided; nobody gets stuck scrolling on the network;
SEQ (single ease question, 1–7) ≥ 5.5 per task.

**Round 2, after building:** the same tasks with 5 new participants on real phones over the tunnel;
compare. If Explore is rarely opened, that is fine; if visitors leave the tour before chapter 3, shorten
chapters 1–2 first.

**Optional, later:** a one-question exit prompt at the end of chapter 6 ("What will you remember?",
free text) to collect takeaways in the visitor's words, which then feed the text writer. No tracking
beyond that.
