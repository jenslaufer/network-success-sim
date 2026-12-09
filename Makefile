# All Rust runs in Docker (compose service `rust`); R/Quarto run on the host.
RUN  := docker compose run --rm rust
WASM := /target/wasm32-unknown-unknown/wasm/viz.wasm
SEEDS := 1 2 3 4 5

.PHONY: image test sim report web up url down

image:
	docker compose --profile dev build

test:
	$(RUN) cargo test --release

sim:
	$(RUN) sh -c 'for s in $(SEEDS); do cargo run -q --release -- --seed $$s --out data/ba/nodes_seed$$s.csv; done \
	  && for m in ba er; do cargo run -q --release -- --model $$m --n 10000 --m 3 --seed 1 --edges data/metrics/$${m}_edges.csv; done \
	  && for s in $(SEEDS); do cargo run -q --release -- --model fitness --seed $$s --out data/fitness/nodes_seed$$s.csv; done \
	  && for m in ba er fitness; do for s in $(SEEDS); do cargo run -q --release -- --model $$m --n 10000 --m 3 --seed $$s \
	       --out data/robust/$${m}_nodes_seed$$s.csv --attack data/robust/$${m}_attack_seed$$s.csv; done; done'

report:
	quarto render analysis/ba_powerlaw.qmd
	quarto render analysis/network_metrics.qmd
	quarto render analysis/fitness.qmd
	quarto render analysis/robustness.qmd
	mkdir -p web/reports && cp analysis/*.html web/reports/

web:
	$(RUN) sh -c 'cargo build --profile wasm --bin viz --features visualization_wasm --target wasm32-unknown-unknown \
	  && wasm-bindgen --target web --no-typescript --out-dir web/pkg $(WASM) \
	  && wasm-opt -Oz --strip-debug --strip-producers -o web/pkg/viz_bg.wasm web/pkg/viz_bg.wasm'

up:
	docker compose up -d

url:
	@docker compose logs tunnel | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -1

down:
	docker compose down
