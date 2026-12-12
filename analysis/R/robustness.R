# Code for robustness.qmd and en/robustness.qmd; each `## ---- label` is one chunk.

## ---- setup
library(tidyverse)

blue <- "#257de0"
orange <- "#f47230"
theme_set(theme_minimal(base_size = 13) +
  theme(panel.grid.minor = element_blank(), legend.position = "top"))

models <- c(ba = "BA", er = tr("Zufallsnetz", "Random network"), fitness = "Fitness")
read_robust <- function(kind) {
  list.files(here::here("data/robust"), str_glue("_{kind}_seed\\d+\\.csv$"), full.names = TRUE) |>
    set_names(basename) |>
    map(read_csv, show_col_types = FALSE) |>
    list_rbind(names_to = "file") |>
    mutate(id_model = str_extract(file, "^[a-z]+"),
           model = factor(models[id_model], levels = models),
           seed = str_extract(file, "\\d+(?=\\.csv)"), .keep = "unused")
}
attack <- read_robust("attack")
nodes <- read_robust("nodes")
n <- n_distinct(nodes$id)
strategies <- c(random = tr("Zufälliger Ausfall", "Random failure"),
                degree = tr("Gezielter Angriff", "Targeted attack"))
attack <- attack |>
  mutate(f = removed / n, s = giant / n, strategy = factor(strategies[strategy], levels = strategies))

# Molloy–Reed prediction for random failure: κ₀ = <k²>/<k>, f_c = 1 − 1/(κ₀ − 1)
predicted <- nodes |>
  summarise(kappa = mean(degree^2) / mean(degree), mean_k = mean(degree), .by = c(id_model, model, seed)) |>
  summarise(kappa = mean(kappa), mean_k = mean(mean_k), .by = c(id_model, model)) |>
  mutate(f_c = 1 - 1 / (kappa - 1), strategy = factor(strategies["random"], levels = strategies))
f_c <- \(mod) predicted$f_c[predicted$id_model == mod]

# share of all edge ends held by the best-connected 5 % of nodes (mean over seeds)
top5 <- nodes |>
  summarise(share = sum(sort(degree, decreasing = TRUE)[seq_len(n() / 20)]) / sum(degree),
            .by = c(id_model, seed)) |>
  summarise(share = mean(share), .by = id_model) |>
  deframe()

# share removed when S/N first drops below 50 % and 5 % (mean over seeds)
first_below <- \(f, s, x) min(f[s < x], 1)
measured <- attack |>
  summarise(f50 = first_below(f, s, 0.5), f05 = first_below(f, s, 0.05), .by = c(id_model, model, strategy, seed)) |>
  summarise(f50 = mean(f50), f05 = mean(f05), .by = c(id_model, model, strategy))

## ---- fig-curves
attack |>
  filter(removed %% 20 == 0) |>
  summarise(s_mean = mean(s), s_min = min(s), s_max = max(s), .by = c(model, strategy, f)) |>
  ggplot(aes(f, s_mean, colour = strategy, fill = strategy)) +
  geom_ribbon(aes(ymin = s_min, ymax = s_max), alpha = 0.2, colour = NA) +
  geom_line(linewidth = 0.8) +
  geom_vline(data = predicted, aes(xintercept = f_c), linetype = "dashed", colour = "grey40") +
  facet_wrap(~model) +
  scale_colour_manual(NULL, values = c(blue, orange) |> set_names(strategies), aesthetics = c("colour", "fill")) +
  scale_x_continuous(labels = scales::label_percent(decimal.mark = dec)) +
  scale_y_continuous(labels = scales::label_percent(decimal.mark = dec)) +
  labs(x = tr("Entfernter Anteil f", "Removed share f"), y = tr("Riesenkomponente S / N", "Giant component S / N"))

## ---- tbl-threshold

measured |>
  left_join(select(predicted, -mean_k), by = c("id_model", "model", "strategy")) |>
  arrange(model, strategy) |>
  transmute(model, strategy,
            f50 = pct(f50), f05 = pct(f05),
            kappa = if_else(is.na(kappa), "", fmt(kappa, 1)),
            f_c = if_else(is.na(f_c), "", pct(f_c))) |>
  knitr::kable(col.names = tr(c("Modell", "Strategie", "S < 50 % bei", "S < 5 % bei", "κ₀", "Theorie f_c"),
                              c("Model", "Strategy", "S < 50% at", "S < 5% at", "κ₀", "Theory f_c")))

## ---- f05
# share removed when S first drops below 5 %; model "ba" / "er" / "fitness", strategy "random" / "degree"
f05 <- \(mod, strat) measured |> filter(id_model == mod, strategy == strategies[strat]) |> pull(f05) |> pct()
