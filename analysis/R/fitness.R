# Code for fitness.qmd and en/fitness.qmd; each `## ---- label` is one chunk.

## ---- setup
library(tidyverse)
library(poweRlaw)

blue <- "#257de0"    # fitness model
orange <- "#f47230"  # theory
grey <- "#8a8a8a"    # BA for comparison
theme_set(theme_minimal(base_size = 13) +
  theme(panel.grid.minor = element_blank(), legend.position = "top"))

read_runs <- function(dir) {
  list.files(here::here(dir), "^nodes_seed\\d+\\.csv$", full.names = TRUE) |>
    set_names(\(f) str_extract(f, "\\d+(?=\\.csv)")) |>
    map(read_csv, show_col_types = FALSE) |>
    list_rbind(names_to = "seed")
}
fit_nodes <- read_runs("data/fitness")
ba_nodes <- read_runs("data/ba")
m <- 3
n <- n_distinct(fit_nodes$id)

# C solves  ∫ η / (C − η) dη = 1  for η ~ U[0, 1),  i.e.  C·ln(C / (C − 1)) = 2
C <- uniroot(\(c) c * log(c / (c - 1)) - 2, c(1.0001, 3))$root
# local slope of k^-(1+C) / ln(k/m)
mf_slope <- \(k) -(1 + C) - 1 / log(k / m)

# the 20 largest hubs per seed; the largest hub (mean over seeds)
top <- \(d) d |> slice_max(degree, n = 20, by = seed)
hub <- \(d) d |>
  mutate(age_rank = rank(birth, ties.method = "first"), .by = seed) |>
  slice_max(degree, n = 1, by = seed, with_ties = FALSE) |>
  summarise(k_max = mean(degree), share = mean(degree / (2 * (m * (m + 1) / 2 + (n - m - 1) * m))),
            age_rank = mean(age_rank), fitness = mean(fitness))

# P(the younger of two random nodes has more edges), pairs with different birth and degree
overtake <- \(d) d |>
  split(~seed) |>
  map_dbl(\(x) {
    set.seed(1)
    i <- sample(nrow(x), 2e5, TRUE); j <- sample(nrow(x), 2e5, TRUE)
    a <- x[i, ]; b <- x[j, ]
    keep <- a$birth != b$birth & a$degree != b$degree
    young_wins <- if_else(a$birth > b$birth, a$degree > b$degree, b$degree > a$degree)
    mean(young_wins[keep])
  }) |>
  mean()
ov_ba <- overtake(ba_nodes); ov_fit <- overtake(fit_nodes)

## ---- fig-beta
beta <- fit_nodes |>
  filter(birth > 0) |>
  mutate(eta = floor(fitness * 20) / 20 + 0.025,
         x = log(n / birth), y = log(degree / m)) |>
  summarise(beta = sum(x * y) / sum(x^2), nodes = n(), .by = eta)
# the fittest class: measured against theory
beta_top <- slice_max(beta, eta)

theory <- tr("Theorie  η / C", "Theory  η / C")
ggplot(beta, aes(eta, beta)) +
  geom_abline(aes(intercept = 0, slope = 1 / C, colour = theory), linewidth = 0.8) +
  geom_point(aes(colour = "Simulation"), size = 2) +
  scale_colour_manual(NULL, values = c(blue, orange) |> set_names("Simulation", theory)) +
  labs(x = "Fitness η", y = tr("Wachstumsexponent β", "Growth exponent β"))

## ---- fig-hubs
# mean fitness of the 20 largest hubs (all nodes: 0.5 on average)
top_eta <- mean(top(fit_nodes)$fitness)
ggplot() +
  geom_point(data = top(ba_nodes), aes(birth + 1, degree), colour = grey, size = 1.6, alpha = 0.6) +
  geom_point(data = top(fit_nodes), aes(birth + 1, degree, colour = fitness), size = 2) +
  scale_colour_gradient("Fitness η", low = "#84b9f3", high = "#0e3d7e", limits = c(0, 1)) +
  scale_x_log10(labels = scales::label_number(big.mark = big)) +
  scale_y_log10(labels = scales::label_number(big.mark = big)) +
  labs(x = tr("Ankunftsschritt tᵢ + 1", "Arrival step tᵢ + 1"), y = tr("Endgrad k", "Final degree k")) +
  theme(legend.position = "right")

## ---- tbl-hubs
bind_rows(BA = hub(ba_nodes), Fitness = hub(fit_nodes), .id = "model") |>
  mutate(k_max = round(k_max), share = pct(share, 0.1),
         age_rank = fmt(age_rank, 1), fitness = fmt(fitness)) |>
  knitr::kable(col.names = tr(c("Modell", "k_max", "Anteil aller Kantenenden", "Ankunftsrang", "Fitness"),
                              c("Model", "k_max", "Share of all edge ends", "Arrival rank", "Fitness")))

## ---- overtake
# latest arrival step among the 20 largest hubs, mean over seeds
latest <- \(d) top(d) |> summarise(t = max(birth), .by = seed) |> pull(t) |> mean()

## ---- tbl-overtake
# log10 t* for a latecomer (η = 1, step 1,000) against an early node (step 10)
t_star <- tibble(eta_i = c(0.5, 0.8, 0.9, 0.95)) |>
  mutate(log_t = (1 * log10(1000) - eta_i * log10(10)) / (1 - eta_i))
t_star |>
  transmute(eta_i = fmt(eta_i),
            size = if_else(log_t < 7, num(round(10^log_t)), paste0("10^", round(log_t), "^"))) |>
  knitr::kable(col.names = tr(c("Fitness des frühen Knotens", "Überholt bei Netzgröße"),
                              c("Fitness of the early node", "Overtaken at network size")))

## ---- fig-ccdf
ccdf <- \(d) d |> count(degree) |> arrange(desc(degree)) |> mutate(p = cumsum(n) / sum(n))
bind_rows(BA = ccdf(ba_nodes), Fitness = ccdf(fit_nodes), .id = "model") |>
  ggplot(aes(degree, p, colour = model)) +
  geom_point(size = 1, alpha = 0.7) +
  scale_x_log10(labels = scales::label_number(big.mark = big)) +
  scale_y_log10(labels = scales::label_log()) +
  scale_colour_manual(NULL, values = c(BA = grey, Fitness = blue)) +
  labs(x = tr("Grad k (Zahl der Verbindungen)", "Degree k (number of links)"),
       y = tr("Anteil der Knoten mit Grad ≥ k", "Share of nodes with degree ≥ k"))

## ---- tbl-fit
# mean-field degree distribution for uniform fitness: p(k) = ∫ (C/η) m^(C/η) k^-(1 + C/η) dη
# (at k = m the integrand diverges as η → 0; the fit never starts that low)
k_grid <- (m + 1):1e5
p_mf <- map_dbl(k_grid, \(k) integrate(\(e) (C / e) * (m / k)^(C / e) / k, 0, 1)$value)
# γ the fit would report with unlimited data from p_mf, from k_min on (see ba_powerlaw.R)
gamma_mf <- \(k_min) {
  keep <- k_grid >= k_min
  target <- weighted.mean(log(k_grid[keep]), p_mf[keep])
  uniroot(\(g) weighted.mean(log(k_grid[keep]), k_grid[keep]^-g) - target, c(1.5, 5))$root
}

fit_seeds <- \(nodes) nodes |>
  split(~seed) |>
  map(\(d) {
    est <- estimate_xmin(displ$new(d$degree), xmins = m:60)
    tibble(k_min = est$xmin, gamma = est$pars, k_max = max(d$degree))
  }) |>
  list_rbind(names_to = "seed")
fits <- fit_seeds(fit_nodes) |> mutate(gamma_mf = map_dbl(k_min, gamma_mf), .after = gamma)
gamma_ba <- mean(fit_seeds(ba_nodes)$gamma)
fits |>
  mutate(across(c(gamma, gamma_mf), \(x) fmt(x, 3)), k_max = num(k_max)) |>
  knitr::kable(col.names = tr(c("Seed", "k_min", "γ (Fit)", "γ (Mean-Field-Theorie, ab k_min)", "k_max"),
                              c("Seed", "k_min", "γ (fit)", "γ (mean-field theory, from k_min)", "k_max")))
