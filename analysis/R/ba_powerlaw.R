# Code for ba_powerlaw.qmd and en/ba_powerlaw.qmd; each `## ---- label` is one chunk.

## ---- setup
library(tidyverse)
library(poweRlaw)

blue <- "#257de0"    # simulation
orange <- "#f47230"  # theory
theme_set(theme_minimal(base_size = 13) +
  theme(panel.grid.minor = element_blank(), legend.position = "top"))

m <- 3
nodes <- list.files(here::here("data/ba"), "^nodes_seed\\d+\\.csv$", full.names = TRUE) |>
  set_names(\(f) str_extract(f, "\\d+(?=\\.csv)")) |>
  map(read_csv, show_col_types = FALSE) |>
  list_rbind(names_to = "seed")
n <- n_distinct(nodes$id)

## ---- fig-ccdf
ccdf <- nodes |>
  count(degree) |>
  arrange(desc(degree)) |>
  mutate(p = cumsum(n) / sum(n))
theory <- tibble(degree = unique(round(10^seq(log10(m), log10(max(ccdf$degree)), length.out = 200)))) |>
  mutate(p = m * (m + 1) / (degree * (degree + 1)))
theory_label <- tr("Theorie  m(m+1)/(k(k+1))", "Theory  m(m+1)/(k(k+1))")

ggplot(ccdf, aes(degree, p)) +
  geom_line(data = theory, aes(colour = theory_label), linewidth = 0.8) +
  geom_point(aes(colour = "Simulation"), size = 1.2, alpha = 0.7) +
  scale_x_log10(labels = scales::label_number(big.mark = big)) +
  scale_y_log10(labels = scales::label_log()) +
  scale_colour_manual(NULL, values = c(blue, orange) |> set_names("Simulation", theory_label)) +
  labs(x = tr("Grad k", "Degree k"), y = "P(K ≥ k)")

## ---- tbl-fit
fit <- nodes |>
  split(~seed) |>
  map(\(d) {
    pl <- displ$new(d$degree)
    est <- estimate_xmin(pl, xmins = m:60)
    tibble(k_min = est$xmin, gamma = est$pars, ks = est$gof,
           tail_share = mean(d$degree >= est$xmin), k_max = max(d$degree))
  }) |>
  list_rbind(names_to = "seed")

fit |>
  mutate(gamma = fmt(gamma, 3), ks = fmt(ks, 4), tail_share = pct(tail_share, 0.1)) |>
  knitr::kable(col.names = tr(c("Seed", "k_min", "γ", "KS-Distanz", "Anteil im Tail", "k_max"),
                              c("Seed", "k_min", "γ", "KS distance", "Share in tail", "k_max")))

## ---- fig-birth
by_birth <- nodes |>
  filter(birth > 0) |>
  mutate(bin = round(log10(birth) * 10) / 10) |>
  summarise(birth = 10^mean(log10(birth)), degree = mean(degree), .by = bin)
birth_theory <- tibble(birth = 10^seq(0, log10(n), length.out = 100)) |>
  mutate(degree = m * sqrt(n / birth))
birth_label <- tr("Theorie  m·√(N/tᵢ)", "Theory  m·√(N/tᵢ)")

ggplot(by_birth, aes(birth, degree)) +
  geom_line(data = birth_theory, aes(colour = birth_label), linewidth = 0.8) +
  geom_point(aes(colour = "Simulation"), size = 2) +
  scale_x_log10(labels = scales::label_number(big.mark = big)) +
  scale_y_log10() +
  scale_colour_manual(NULL, values = c(blue, orange) |> set_names("Simulation", birth_label)) +
  labs(x = tr("Ankunftsschritt tᵢ", "Arrival step tᵢ"), y = tr("Endgrad k", "Final degree k"))
