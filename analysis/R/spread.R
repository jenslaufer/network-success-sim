# Code for spread.qmd and en/spread.qmd; each `## ---- label` is one chunk.

## ---- setup
library(tidyverse)

theme_set(theme_minimal(base_size = 13) +
  theme(panel.grid.minor = element_blank(), legend.position = "top", panel.spacing.x = unit(1.5, "lines")))

n <- 625 # dots per network, N in src/structures.rs
kinds <- c(random = tr("Zufall", "Random"), `small-world` = tr("Kleine Welt", "Small world"),
           `scale-free` = tr("Skalenfrei", "Scale-free"), hierarchical = tr("Hierarchisch", "Hierarchical"))
kind_col <- c("#8c8c8c", "#257de0", "#f47230", "#2a9d5c") |> set_names(kinds)
roles <- c(hub = tr("Größter Hub", "Biggest hub"), edge = tr("Rand", "Edge"), random = tr("Zufall", "Random"))
role_col <- c("#f47230", "#257de0", "#8c8c8c") |> set_names(roles)

runs <- read_csv(here::here("data/spread/runs.csv"), show_col_types = FALSE)
curves <- read_csv(here::here("data/spread/curves.csv"), show_col_types = FALSE)

# final reach per setting: mean, 10th and 90th percentile over net seeds × runs
reach <- runs |>
  summarise(m = mean(reach), q10 = quantile(reach, 0.1), q90 = quantile(reach, 0.9),
            .by = c(kind, role, theta, p, d))
at <- \(k, r, th, pp, dd) reach$m[reach$kind == k & reach$role == r & reach$theta == th &
                                    near(reach$p, pp) & reach$d == dd]
# "12 %" for one setting
rs <- \(k, r, th, pp, dd) pct(at(k, r, th, pp, dd))
# lowest and highest mean reach over the four kinds, as "a–b"
span_k <- \(r, th, pp, dd) {
  x <- map_dbl(names(kinds), \(k) at(k, r, th, pp, dd))
  str_glue("{pct(min(x))}–{pct(max(x))}")
}
# the smallest p on the grid at which the mean reach reaches half the network
p_needed <- \(k, r, th, dd) {
  x <- reach |> filter(kind == k, role == r, theta == th, d == dd, m >= 0.5)
  if (nrow(x) == 0) NA else min(x$p)
}
best <- \(k, r, th) max(reach$m[reach$kind == k & reach$role == r & reach$theta == th])
share_runs <- \(k, r, th, pp, dd, f) {
  x <- runs$reach[runs$kind == k & runs$role == r & runs$theta == th & near(runs$p, pp) & runs$d == dd]
  mean(f(x))
}

# reach against p, one panel per θ, one line per kind; start at the hub
reach_plot <- function(dd) {
  reach |>
    filter(role == "hub", d == dd) |>
    mutate(kind = factor(kinds[kind], levels = kinds),
           theta = factor(theta, labels = tr(c("braucht 1 Bekannten", "braucht 2", "braucht 3"),
                                             c("needs 1 friend", "needs 2", "needs 3")))) |>
    ggplot(aes(p, m, colour = kind, fill = kind)) +
    geom_ribbon(aes(ymin = q10, ymax = q90), alpha = 0.12, colour = NA) +
    geom_line(linewidth = 0.8) +
    geom_point(size = 1) +
    facet_wrap(~theta) +
    scale_colour_manual(NULL, values = kind_col, aesthetics = c("colour", "fill")) +
    scale_x_log10(breaks = c(0.01, 0.05, 0.2, 1), labels = scales::label_percent(decimal.mark = dec)) +
    scale_y_continuous(labels = scales::label_percent(decimal.mark = dec), limits = c(0, 1)) +
    labs(x = tr("Ansteckungskraft p", "Contagion strength p"), y = tr("Erreicht", "Reached"))
}

## ---- checks
# Every qualitative claim in the prose, checked against the runs.
ks <- names(kinds)
# θ = 1: three rounds at 10 % beat one round at 20 %, in every network and from every start
for (k in ks) for (r in names(roles)) stopifnot(at(k, r, 1, 0.1, 3) > at(k, r, 1, 0.2, 1))
# θ = 1, p = 10 %: the small world lags behind the other three for every d (from the hub)
for (dd in 1:5) stopifnot(at("small-world", "hub", 1, 0.1, dd) == min(map_dbl(ks, \(k) at(k, "hub", 1, 0.1, dd))))
# θ = 1, d = 3, p = 20 %: every network above 90 % from the hub
stopifnot(all(map_dbl(ks, \(k) at(k, "hub", 1, 0.2, 3)) > 0.9))
# θ = 1, d = 1, p ≥ 50 %: above 90 % everywhere except from the edge of the random network,
# whose start is mostly cut off: there p = 100 % reaches almost nobody in most runs
simple <- reach |> filter(theta == 1, d == 1, p >= 0.5)
stopifnot(all(simple$m[!(simple$kind == "random" & simple$role == "edge")] > 0.9),
          all(simple$m[simple$kind == "random" & simple$role == "edge"] < 0.5),
          share_runs("random", "edge", 1, 1, 1, \(x) x < 0.05) > 0.5)
# θ = 1, d = 1, p ≤ 15 %: the two networks with hubs are ahead of the two without
for (pp in c(0.01, 0.02, 0.05, 0.1, 0.15)) {
  stopifnot(min(at("scale-free", "hub", 1, pp, 1), at("hierarchical", "hub", 1, pp, 1)) >
              max(at("random", "hub", 1, pp, 1), at("small-world", "hub", 1, pp, 1)))
}
# θ = 1, p ≥ 20 %, d ≥ 3: the start place is secondary outside the random network (hub and edge within 5 points)
far <- reach |> filter(theta == 1, p >= 0.2, d >= 3, kind != "random") |>
  summarise(gap = abs(m[role == "hub"] - m[role == "edge"]), .by = c(kind, p, d))
stopifnot(nrow(far) > 0, all(far$gap < 0.05))
# θ = 2: the random network never spreads a belief, whatever p, d and start
stopifnot(max(reach$m[reach$kind == "random" & reach$theta == 2]) < 0.02)
# θ = 2, from the hub, d = 3: scale-free leads from 30 % to 70 %; the small world gets almost everyone at 70 %
stopifnot(at("small-world", "hub", 2, 0.7, 3) > 0.9)
for (pp in c(0.3, 0.4, 0.5, 0.7)) stopifnot(at("scale-free", "hub", 2, pp, 3) == max(map_dbl(ks, \(k) at(k, "hub", 2, pp, 3))))
# θ = 2: longer talk lowers the p the small world needs
sw_p <- map_dbl(c(1, 3, 5), \(dd) p_needed("small-world", "hub", 2, dd))
stopifnot(!is.na(sw_p), sw_p[1] > sw_p[2], sw_p[2] > sw_p[3])
# θ = 2, d = 3, random start: the small world overtakes scale-free at high p, not at moderate p
stopifnot(at("small-world", "random", 2, 0.7, 3) > at("scale-free", "random", 2, 0.7, 3),
          at("small-world", "random", 2, 0.5, 3) < at("scale-free", "random", 2, 0.5, 3))
# scale-free from a random start: either it takes off or it dies (few runs in between)
stopifnot(share_runs("scale-free", "random", 2, 0.7, 3, \(x) x > 0.1 & x < 0.9) < 0.1)
# hierarchical: stuck in a module from a random start, the hub reaches more but under half
stopifnot(best("hierarchical", "random", 2) < 0.1, best("hierarchical", "hub", 2) < 0.5,
          best("hierarchical", "hub", 2) > 3 * best("hierarchical", "random", 2))
# the random network's edge has almost no friends: tiny seed set
stopifnot(mean(runs$seeds[runs$kind == "random" & runs$role == "edge"]) < 2,
          n_distinct(runs$dot[runs$kind == "hierarchical" & runs$role == "hub"]) == 1)
# start place (θ = 2, d = 3, p = 50 %): it matters in the two networks with hubs, most in
# scale-free; far less in the small world; in the random network nothing spreads from anywhere
gap <- \(k) at(k, "hub", 2, 0.5, 3) - at(k, "edge", 2, 0.5, 3)
stopifnot(gap("scale-free") > gap("hierarchical"), gap("hierarchical") > 3 * gap("small-world"),
          gap("scale-free") > 3 * gap("small-world"), abs(gap("random")) < 0.01,
          at("hierarchical", "hub", 2, 0.5, 3) > 5 * at("hierarchical", "edge", 2, 0.5, 3))
# θ = 3: the small world stays below 5 % even at p = 100 %, for every d and start
stopifnot(all(reach$m[reach$theta == 3 & reach$kind == "small-world" & reach$p == 1] < 0.05))
# θ = 3: nothing spreads beyond 15 % except from the scale-free hub
stopifnot(max(reach$m[reach$theta == 3 & !(reach$kind == "scale-free" & reach$role == "hub")]) < 0.15)
# … and from the scale-free hub only at high p, all or nothing
stopifnot(at("scale-free", "hub", 3, 0.3, 5) < 0.05, best("scale-free", "hub", 3) > 0.3,
          share_runs("scale-free", "hub", 3, 1, 1, \(x) x > 0.1 & x < 0.9) < 0.05)
# … at p = 100 % about every other run takes off (35–65 %)
stopifnot(between(share_runs("scale-free", "hub", 3, 1, 1, \(x) x > 0.5), 0.35, 0.65))

## ---- fig-d1
reach_plot(1)

## ---- fig-d3
reach_plot(3)

## ---- fig-d5
reach_plot(5)

## ---- fig-roles
reach |>
  filter(theta == 2, d == 3) |>
  mutate(kind = factor(kinds[kind], levels = kinds), role = factor(roles[role], levels = roles)) |>
  ggplot(aes(p, m, colour = role, fill = role)) +
  geom_ribbon(aes(ymin = q10, ymax = q90), alpha = 0.12, colour = NA) +
  geom_line(linewidth = 0.8) +
  geom_point(size = 1) +
  facet_wrap(~kind, nrow = 1) +
  scale_colour_manual(NULL, values = role_col, aesthetics = c("colour", "fill")) +
  scale_x_log10(breaks = c(0.01, 0.1, 1), labels = scales::label_percent(decimal.mark = dec)) +
  scale_y_continuous(labels = scales::label_percent(decimal.mark = dec), limits = c(0, 1)) +
  labs(x = tr("Ansteckungskraft p", "Contagion strength p"), y = tr("Erreicht", "Reached"))

## ---- tbl-roles
runs |>
  distinct(kind, net_seed, role, run, dot, seeds) |>
  summarise(dots = n_distinct(paste(net_seed, dot)), seeds = mean(seeds), .by = c(kind, role)) |>
  mutate(kind = factor(kinds[kind], levels = kinds), role = factor(roles[role], levels = roles)) |>
  arrange(kind, role) |>
  transmute(kind, role, dots = num(dots), seeds = fmt(seeds, 1)) |>
  knitr::kable(col.names = tr(c("Netz", "Start", "verschiedene Startpunkte", "Startgruppe (Mittel)"),
                              c("Network", "Start", "distinct start dots", "seed set (mean)")),
               align = "llrr")

## ---- curves
# example runs from the hub, d = 3: a simple product (θ = 1, p = 10 %) and a persuasion product
# (θ = 2, p = 50 %)
examples <- tibble(theta = c(1, 2), p = c(0.1, 0.5),
                   product = tr(c("braucht 1 Bekannten, p = 10 %", "braucht 2 Bekannte, p = 50 %"),
                                c("needs 1 friend, p = 10%", "needs 2 friends, p = 50%")))
ex <- curves |>
  filter(role == "hub", d == 3) |>
  inner_join(examples, by = c("theta", "p"), relationship = "many-to-one") |>
  mutate(kind = factor(kinds[kind], levels = kinds), share = adopted / n,
         product = factor(product, levels = examples$product))
# rounds until the run stops, median over the example runs that reach more than half
rounds_ex <- runs |>
  filter(role == "hub", d == 3, reach > 0.5) |>
  inner_join(examples, by = c("theta", "p")) |>
  summarise(rounds = median(rounds), .by = c(kind, theta))
rounds_of <- \(k, th) rounds_ex$rounds[rounds_ex$kind == k & rounds_ex$theta == th]
stopifnot(rounds_of("small-world", 2) > 2 * rounds_of("scale-free", 2),
          at("small-world", "hub", 1, 0.1, 3) < 0.15)

## ---- fig-curves
ggplot(ex, aes(round, share, colour = product, group = interaction(product, net_seed, run))) +
  geom_line(alpha = 0.15, linewidth = 0.4) +
  facet_wrap(~kind, nrow = 1) +
  scale_colour_manual(NULL, values = c("#257de0", "#f47230") |> set_names(examples$product)) +
  guides(colour = guide_legend(override.aes = list(alpha = 1, linewidth = 1))) +
  scale_y_continuous(labels = scales::label_percent(decimal.mark = dec), limits = c(0, 1)) +
  labs(x = tr("Runde", "Round"), y = tr("Hat übernommen", "Adopted"))

## ---- film-setup
# Film runs (src/bin/film.rs): one network per kind (net seed 1), 200 runs per setting. At θ = 1
# the idea starts at a single dot; reach is then the share of the other dots that adopt.
film <- read_csv(here::here("data/film/runs.csv"), show_col_types = FALSE)
one <- film |> filter(theta == 1, mode == "dot")
stopifnot(all(one$seeds == 1), all(film$mode[film$theta == 1] == "dot"))

# tipping point: random start, d = 1; mean reach and run shares per kind and p
tip <- one |>
  filter(role == "random", d == 1) |>
  summarise(m = mean(reach), lo = mean(reach < 0.05), hi = mean(reach > 0.5), .by = c(kind, p)) |>
  arrange(kind, p)
ps <- sort(unique(tip$p))
# steepest step between neighbouring p on the grid: reach points gained per point of p
steep <- tip |>
  mutate(p_to = lead(p), m_to = lead(m), slope = (m_to - m) / (p_to - p), .by = kind) |>
  slice_max(slope, n = 1, by = kind)
st <- \(k) steep[steep$kind == k, ]
# the p at which the mean reach crosses y, linear between grid points
cross <- \(k, y) with(tip[tip$kind == k, ], approx(m, p, y)$y)
width <- tibble(kind = names(kinds)) |>
  mutate(p10 = map_dbl(kind, cross, 0.1), p90 = map_dbl(kind, cross, 0.9), w = p90 - p10)
wd <- \(k) width[width$kind == k, ]
# "20–25 %" for the steepest step of a kind, "4,9" for its slope
step_of <- \(k) str_glue("{pct(st(k)$p)}–{pct(st(k)$p_to)}")
slope_of <- \(k) fmt(st(k)$slope, 1)
range_of <- \(k) str_glue("{pct(wd(k)$p10)}–{pct(wd(k)$p90)}")

# luck: three settings around each kind's steepest step (its two ends and the next p up)
settings <- steep |>
  transmute(kind, a = p, b = p_to, c = ps[match(p_to, ps) + 1]) |>
  pivot_longer(-kind, names_to = "at", values_to = "p")
hub_lo <- one |> filter(role == "hub", d == 1) |> summarise(hub_lo = mean(reach < 0.05), .by = c(kind, p))
luck <- settings |> left_join(tip, by = c("kind", "p")) |> left_join(hub_lo, by = c("kind", "p"))
lk <- \(k, a) luck[luck$kind == k & luck$at == a, ]
# runs that take off (reach 5 % or more): where they land, 10th to 90th percentile
took <- one |>
  filter(role == "random", d == 1, reach >= 0.05) |>
  inner_join(settings, by = c("kind", "p")) |>
  summarise(q10 = quantile(reach, 0.1), q90 = quantile(reach, 0.9), .by = c(kind, at))
tk <- \(k, a) took[took$kind == k & took$at == a, ]

# broadcast or chain: structural virality of hub and edge runs, d = 1, in two reach bands
vir <- one |>
  filter(d == 1, role %in% c("hub", "edge"), !is.na(virality), reach >= 0.5) |>
  mutate(band = if_else(reach >= 0.9, "all", "most"))
vmed <- vir |> summarise(v = median(virality), p = median(p), n = n(), .by = c(kind, band, role))
vm <- \(k, b, r) vmed$v[vmed$kind == k & vmed$band == b & vmed$role == r]
vs <- \(k, b, r) fmt(vm(k, b, r), 1)
# fair comparison: hub against edge within the same kind, d, band and p (at least 10 runs each);
# g = how much flatter the hub's tree is, as a share of the edge's median
strat <- one |>
  filter(role %in% c("hub", "edge"), !is.na(virality), reach >= 0.5) |>
  mutate(band = if_else(reach >= 0.9, "all", "most")) |>
  summarise(v = median(virality), n = n(), .by = c(kind, d, band, p, role)) |>
  pivot_wider(names_from = role, values_from = c(v, n)) |>
  filter(n_hub >= 10, n_edge >= 10) |>
  mutate(g = (v_edge - v_hub) / v_edge)
g_of <- \(k, b = c("most", "all")) strat$g[strat$kind %in% k & strat$band %in% b]
# "11–19 %" for a set of strata
g_range <- \(k, b = c("most", "all")) str_glue("{pct(min(g_of(k, b)))}–{pct(max(g_of(k, b)))}")
# reference trees with n dots: a star (one tells everyone) and a chain (each tells one)
star <- 2 * (n - 1) / n
chain <- (n + 1) / 3

# Every typed claim of the three sections, checked against the runs.
ks <- names(kinds)
# the mean reach climbs with p in every kind (so the 10 % and 90 % crossings are unique)
stopifnot(tip |> summarise(up = all(diff(m) >= 0), .by = kind) |> pull(up) |> all())
# no kind jumps from under 10 % to over 90 % between two neighbouring p
stopifnot(!any(steep$m < 0.1 & steep$m_to > 0.9), all(width$w > 0.1))
# the small world has the narrowest rise, the two networks with hubs the widest
stopifnot(wd("small-world")$w == min(width$w),
          min(wd("scale-free")$w, wd("hierarchical")$w) > max(wd("random")$w, wd("small-world")$w))
# random and small world rise steeper at their steepest step than the two networks with hubs
stopifnot(min(st("random")$slope, st("small-world")$slope) > max(st("scale-free")$slope, st("hierarchical")$slope))
# the random network rises earlier than the small world
stopifnot(wd("random")$p10 < wd("small-world")$p10)
# the networks with hubs start rising first
stopifnot(max(wd("scale-free")$p10, wd("hierarchical")$p10) < min(wd("random")$p10, wd("small-world")$p10))
# luck at the top of each steepest step: at least 15 % of runs die under 5 %, at least half
# exceed 50 %, under 10 % land between
for (k in ks) with(lk(k, "b"), stopifnot(lo >= 0.15, hi >= 0.5, 1 - lo - hi < 0.1))
# in the two networks with hubs, runs that take off land within 10 points of each other at all
# three settings, and higher with each step of p; in the scale-free network at the lowest setting
# they stay under half
for (k in c("scale-free", "hierarchical")) {
  x <- took[took$kind == k, ] |> arrange(at)
  stopifnot(all(x$q90 - x$q10 < 0.1), all(diff(x$q10) > 0))
}
stopifnot(tk("scale-free", "a")$q90 < 0.5)
# random network and small world: at the low end of the steepest step they spread wider
for (k in c("random", "small-world")) stopifnot(with(tk(k, "a"), q90 - q10 > 0.2))
# … so in the random network hardly a run (under 5 %) lands within 10 points of the mean
rb <- lk("random", "b")
rb_runs <- one$reach[one$kind == "random" & one$role == "random" & one$d == 1 & near(one$p, rb$p)]
stopifnot(mean(abs(rb_runs - rb$m) < 0.1) < 0.05)
# from the one biggest hub of the scale-free and the hierarchical network no run dies at these
# settings; from the random network's one hub some still do
for (k in c("random", "scale-free", "hierarchical")) stopifnot(n_distinct(one$dot[one$kind == k & one$role == "hub"]) == 1)
stopifnot(all(luck$hub_lo[luck$kind %in% c("scale-free", "hierarchical")] == 0), lk("random", "b")$hub_lo > 0.1)
# in the small world many dots share the highest degree: the hub varies between runs
stopifnot(n_distinct(one$dot[one$kind == "small-world" & one$role == "hub"]) > 1)
# stratified by p, for d = 1 and d = 3: every kind and band has strata to compare
stopifnot(nrow(distinct(strat, kind, d, band)) == length(ks) * 2 * 2)
# scale-free: the hub's tree is flatter at every p, by more than a tenth for runs reaching 90 % or
# more; random and hierarchical: hub and edge differ by little (at most about a tenth), mostly in the
# hub's favour; small world: no difference worth naming (under 5 %)
stopifnot(all(g_of("scale-free", "all") > 0.1), all(g_of("scale-free", "most") > 0),
          all(abs(g_of(c("random", "hierarchical"))) < 0.11),
          mean(g_of(c("random", "hierarchical")) > 0) > 0.8,
          all(abs(g_of("small-world")) < 0.05))
# the network matters more than the start: in both bands and from both starts the order is
# hierarchical < scale-free < random < small world, and the small world's trees are at least
# twice as deep as the scale-free ones
for (b in c("most", "all")) for (r in c("hub", "edge")) {
  stopifnot(!is.unsorted(map_dbl(c("hierarchical", "scale-free", "random", "small-world"), \(k) vm(k, b, r))),
            vm("small-world", b, r) > 2 * vm("scale-free", b, r))
}
# runs that reach almost all have flatter trees than runs that reach most
# (they come from a higher median p)
pm <- \(k, b, r) vmed$p[vmed$kind == k & vmed$band == b & vmed$role == r]
for (k in ks) for (r in c("hub", "edge")) stopifnot(vm(k, "all", r) < vm(k, "most", r), pm(k, "all", r) > pm(k, "most", r))
# every tree lies closer to the star than to the chain
stopifnot(max(vir$virality) < (star + chain) / 2)

## ---- fig-tipping
ggplot(tip, aes(p, m, colour = factor(kinds[kind], levels = kinds))) +
  geom_segment(data = steep, aes(x = p, xend = p_to, y = m, yend = m_to), linewidth = 3, alpha = 0.3) +
  geom_line(linewidth = 0.8) +
  geom_point(size = 1.2) +
  scale_colour_manual(NULL, values = kind_col) +
  scale_x_continuous(labels = scales::label_percent(decimal.mark = dec), breaks = seq(0, 1, 0.2)) +
  scale_y_continuous(labels = scales::label_percent(decimal.mark = dec), limits = c(0, 1)) +
  labs(x = tr("Ansteckungskraft p", "Contagion strength p"), y = tr("Erreicht (Mittel)", "Reached (mean)"))

## ---- fig-luck
luck_runs <- one |>
  filter(role == "random", d == 1) |>
  inner_join(settings, by = c("kind", "p")) |>
  mutate(kind = factor(kinds[kind], levels = kinds), p = fct_reorder(pct(p), p))
ggplot(luck_runs, aes(p, reach)) +
  geom_hline(yintercept = c(0.05, 0.5), linetype = "dashed", colour = "grey60") +
  geom_jitter(aes(colour = kind), width = 0.3, height = 0, size = 0.6, alpha = 0.4, show.legend = FALSE) +
  facet_wrap(~kind, nrow = 1, scales = "free_x") +
  scale_colour_manual(NULL, values = kind_col) +
  scale_y_continuous(labels = scales::label_percent(decimal.mark = dec), limits = c(0, 1)) +
  labs(x = tr("Ansteckungskraft p", "Contagion strength p"), y = tr("Erreicht (je Lauf)", "Reached (per run)"))

## ---- tbl-film
luck |>
  mutate(kind = factor(kinds[kind], levels = kinds)) |>
  arrange(kind, p) |>
  transmute(kind, p = pct(p), m = pct(m), lo = pct(lo), hi = pct(hi), hub_lo = pct(hub_lo)) |>
  knitr::kable(col.names = tr(c("Netz", "p", "erreicht (Mittel)", "Läufe unter 5 %", "Läufe über 50 %",
                                "vom Hub: Läufe unter 5 %"),
                              c("Network", "p", "reached (mean)", "runs under 5%", "runs over 50%",
                                "from the hub: runs under 5%")),
               align = "lrrrrr")

## ---- fig-virality
vir |>
  mutate(kind = factor(kinds[kind], levels = kinds), role = factor(roles[role], levels = roles[1:2])) |>
  ggplot(aes(reach, virality, colour = role)) +
  geom_point(size = 0.5, alpha = 0.25) +
  facet_wrap(~kind, nrow = 1) +
  scale_colour_manual(NULL, values = role_col[1:2]) +
  guides(colour = guide_legend(override.aes = list(alpha = 1, size = 2))) +
  scale_x_continuous(labels = scales::label_percent(decimal.mark = dec), breaks = c(0.5, 0.75, 1)) +
  labs(x = tr("Erreicht", "Reached"), y = tr("Strukturelle Viralität", "Structural virality"))
