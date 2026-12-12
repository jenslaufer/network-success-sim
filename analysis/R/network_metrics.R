# Code for network_metrics.qmd and en/network_metrics.qmd; each `## ---- label` is one chunk.

## ---- setup
library(tidyverse)
library(igraph)

blue <- "#257de0"    # BA
orange <- "#f47230"  # ER
models <- c(BA = tr("Skalenfrei (BA)", "Scale-free (BA)"), ER = tr("Zufall (ER)", "Random (ER)"))
cols <- set_names(c(blue, orange), models)
theme_set(theme_minimal(base_size = 13) +
  theme(panel.grid.minor = element_blank(), legend.position = "top"))
scale_model <- scale_colour_manual(NULL, values = cols)
n <- 10000

## ---- load
# Isolated node_df have no edge: create all n vertices explicitly.
load_net <- \(m) graph_from_data_frame(
  read_csv(here::here(sprintf("data/metrics/%s_edges.csv", m)), show_col_types = FALSE),
  directed = FALSE, vertices = tibble(id = 0:(n - 1)))
nets <- list(BA = load_net("ba"), ER = load_net("er"))

node_df <- imap(nets, \(g, m) tibble(
  model = models[[m]],
  in_giant = with(components(g), membership == which.max(csize)),
  degree = degree(g),
  clustering = transitivity(g, "local", isolates = "zero"),
  betweenness = betweenness(g, normalized = TRUE),
  closeness = closeness(g, normalized = TRUE),
  pagerank = page_rank(g)$vector * n,
  coreness = coreness(g),
  knn = knn(g)$knn
)) |> list_rbind()

# column names are keys for s() and the overview table; metric_names translates them
summary_tbl <- imap(nets, \(g, m) {
  comp <- components(g)
  tibble(
    Modell = models[[m]],
    Knoten = vcount(g), Kanten = ecount(g),
    `Mittlerer Grad` = mean(degree(g)), `Max. Grad` = max(degree(g)),
    `Größte Komponente` = max(comp$csize) / vcount(g),
    `Mittlere Distanz` = mean_distance(g), Durchmesser = diameter(g),
    Clustering = transitivity(g, "global"),
    Assortativität = assortativity_degree(g)
  )
}) |> list_rbind()

dist <- imap(nets, \(g, m) {
  d <- distance_table(g)$res
  tibble(model = models[[m]], distance = seq_along(d), share = d / sum(d))
}) |> list_rbind()

# complementary cumulative distribution P(X >= x)
ccdf <- \(df, var) df |>
  filter({{ var }} > 0) |>
  count(model, value = {{ var }}) |>
  arrange(model, desc(value)) |>
  mutate(p = cumsum(n) / sum(n), .by = model)
s <- \(m, col) summary_tbl[[col]][summary_tbl$Modell == models[[m]]]
by_model <- \(m, col) node_df[[col]][node_df$model == models[[m]]]

# numbers and theory values quoted in the text
mean_k <- mean(by_model("BA", "degree"))
m_ba <- min(by_model("BA", "degree"))  # every BA node arrives with m edges
er_range <- quantile(by_model("ER", "degree"), c(0.01, 0.99))
er_in_range <- mean(between(by_model("ER", "degree"), er_range[[1]], er_range[[2]]))
er_core <- max(by_model("ER", "coreness"))
# mean distance: ER ln N / ln<k> and the refinement (ln N − γ_E)/ln<k> + 1/2 (Fronczak et al. 2004);
# BA grows like ln N / ln ln N (scaling only, no prefactor)
euler <- -digamma(1)
l_er_simple <- log(n) / log(mean_k)
l_er_refined <- (log(n) - euler) / log(mean_k) + 1 / 2
l_ba_scale <- log(n) / log(log(n))
# clustering of a random network: two neighbors are linked with probability p = <k>/(N − 1)
c_er_theory <- mean_k / (n - 1)
# betweenness: shares sum to about ℓ − 1; an even split gives each node (ℓ − 1)/N
b_even <- \(m) (s(m, "Mittlere Distanz") - 1) / n
b_max <- \(m) max(by_model(m, "betweenness"))

## ---- tbl-summary
metric_names <- c(
  Knoten = tr("Knoten", "Nodes"), Kanten = tr("Kanten", "Edges"),
  `Mittlerer Grad` = tr("Mittlerer Grad", "Mean degree"), `Max. Grad` = tr("Max. Grad", "Max. degree"),
  `Größte Komponente` = tr("Größte Komponente", "Largest component"),
  `Mittlere Distanz` = tr("Mittlere Distanz", "Mean distance"), Durchmesser = tr("Durchmesser", "Diameter"),
  Clustering = "Clustering", Assortativität = tr("Assortativität", "Assortativity"))
summary_tbl |>
  pivot_longer(-Modell, names_to = "Kennzahl", values_transform = as.numeric) |>
  pivot_wider(names_from = Modell) |>
  mutate(across(-Kennzahl, \(x) case_when(
    Kennzahl == "Größte Komponente" ~ pct(x, 0.1),
    Kennzahl == "Clustering" ~ format(signif(x, 2), decimal.mark = dec, scientific = FALSE),
    Kennzahl %in% c("Mittlere Distanz", "Assortativität") ~ fmt(x, 3),
    TRUE ~ num(round(x))
  )), Kennzahl = metric_names[Kennzahl]) |>
  knitr::kable(align = "lrr", col.names = c(tr("Kennzahl", "Metric"), models[c("BA", "ER")]))

## ---- fig-degree
# theory: BA exact solution m(m+1)/(k(k+1)) from k = m; ER Poisson with the same mean degree
degree_theory <- bind_rows(
  tibble(model = models[["BA"]], value = m_ba:max(by_model("BA", "degree"))) |>
    mutate(p = m_ba * (m_ba + 1) / (value * (value + 1))),
  tibble(model = models[["ER"]], value = 1:max(by_model("ER", "degree"))) |>
    mutate(p = ppois(value - 1, mean_k, lower.tail = FALSE)))
ggplot(ccdf(node_df, degree), aes(value, p, colour = model)) +
  geom_line(data = degree_theory, linetype = "dashed", linewidth = 0.6) +
  geom_point(size = 1.3) +
  scale_x_log10() + scale_y_log10(labels = scales::label_log()) + scale_model +
  labs(x = tr("Grad k", "Degree k"), y = tr("Anteil mit Grad ≥ k", "Share with degree ≥ k"))

## ---- fig-distance
ggplot(dist, aes(distance, share, colour = model)) +
  geom_line(linewidth = 0.8) + geom_point(size = 2.5) +
  scale_x_continuous(breaks = 1:12) +
  scale_y_continuous(labels = scales::label_percent(decimal.mark = dec)) + scale_model +
  labs(x = tr("Distanz (Schritte)", "Distance (steps)"), y = tr("Anteil der Paare", "Share of pairs"))

## ---- fig-clustering
node_df |>
  filter(degree >= 2) |>
  summarise(c = mean(clustering), n = n(), .by = c(model, degree)) |>
  filter(n >= 5) |>
  ggplot(aes(degree, c, colour = model)) +
  geom_point(size = 1.8) +
  scale_x_log10() + scale_y_continuous(labels = scales::label_number(decimal.mark = dec)) + scale_model +
  labs(x = tr("Grad k (Gruppen mit ≥ 5 Knoten)", "Degree k (groups with ≥ 5 nodes)"),
       y = tr("Mittleres Clustering C(k)", "Mean clustering C(k)"))

## ---- fig-betweenness
ggplot(ccdf(node_df, betweenness), aes(value, p, colour = model)) +
  geom_point(size = 1, alpha = 0.6) +
  scale_x_log10(labels = scales::label_log()) + scale_y_log10(labels = scales::label_log()) + scale_model +
  labs(x = "Betweenness", y = tr("Anteil mit Betweenness ≥ x", "Share with betweenness ≥ x"))

## ---- fig-closeness
# max/min closeness within the largest component
close_ratio <- node_df |> filter(in_giant) |> summarise(r = max(closeness) / min(closeness), .by = model) |> deframe()
node_df |>
  filter(in_giant) |>
  ggplot(aes(closeness, colour = model)) +
  geom_density(linewidth = 0.8) +
  scale_x_continuous(labels = scales::label_number(decimal.mark = dec)) + scale_model +
  labs(x = "Closeness", y = tr("Dichte", "Density"))

## ---- fig-pagerank
ggplot(ccdf(node_df, pagerank), aes(value, p, colour = model)) +
  geom_point(size = 1, alpha = 0.6) +
  scale_x_log10(labels = scales::label_number(decimal.mark = dec, drop0trailing = TRUE)) +
  scale_y_log10(labels = scales::label_log()) + scale_model +
  labs(x = tr("PageRank (Mittel = 1)", "PageRank (mean = 1)"),
       y = tr("Anteil mit PageRank ≥ x", "Share with PageRank ≥ x"))

pr_ratio <- node_df |> summarise(r = max(pagerank) / min(pagerank), .by = model) |> deframe()
pr_cor <- node_df |> summarise(r = cor(pagerank, degree), .by = model) |> deframe()

## ---- fig-coreness
node_df |>
  count(model, coreness) |>
  mutate(share = n / sum(n), .by = model) |>
  ggplot(aes(factor(coreness), share, fill = model)) +
  geom_col(position = position_dodge2(preserve = "single", padding = 0.1), width = 0.7) +
  scale_fill_manual(NULL, values = cols) +
  scale_y_continuous(labels = scales::label_percent(decimal.mark = dec)) +
  labs(x = tr("Kernzahl", "Core number"), y = tr("Anteil der Knoten", "Share of nodes"))

## ---- fig-knn
node_df |>
  filter(degree > 0) |>
  summarise(knn = mean(knn), n = n(), .by = c(model, degree)) |>
  filter(n >= 5) |>
  ggplot(aes(degree, knn, colour = model)) +
  geom_point(size = 1.8) +
  scale_x_log10() + scale_model +
  labs(x = tr("Eigener Grad k", "Own degree k"), y = tr("Mittlerer Grad der Nachbarn", "Mean degree of neighbors"))

## ---- friend-paradox
# mean degree of the node at the end of a random edge = <k²>/<k>
friend <- node_df |> summarise(f = mean(degree^2) / mean(degree), .by = model) |> deframe()
deg_var <- node_df |> summarise(v = mean(degree^2) - mean(degree)^2, .by = model) |> deframe()
