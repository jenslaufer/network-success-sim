# All Rust runs in Docker (compose service `rust`); R/Quarto run on the host.
RUN  := docker compose run --rm rust
SEEDS := 1 2 3 4 5

.PHONY: image test sim report web up url down

image:
	docker compose --profile dev build

test:
	$(RUN) sh -c 'cargo test --release && cd webcore && cargo test --release'

sim:
	$(RUN) sh -c 'for s in $(SEEDS); do cargo run -q --release -- --seed $$s --out data/ba/nodes_seed$$s.csv; done \
	  && for m in ba er; do cargo run -q --release -- --model $$m --n 10000 --m 3 --seed 1 --edges data/metrics/$${m}_edges.csv; done \
	  && for s in $(SEEDS); do cargo run -q --release -- --model fitness --seed $$s --out data/fitness/nodes_seed$$s.csv; done \
	  && for m in ba er fitness; do for s in $(SEEDS); do cargo run -q --release -- --model $$m --n 10000 --m 3 --seed $$s \
	       --out data/robust/$${m}_nodes_seed$$s.csv --attack data/robust/$${m}_attack_seed$$s.csv; done; done'

# Reports in German (analysis/*.qmd) and English (analysis/en/*.qmd); code in analysis/R/
report:
	for r in ba_powerlaw network_metrics fitness robustness; do \
	  quarto render analysis/$$r.qmd && quarto render analysis/en/$$r.qmd || exit 1; done
	mkdir -p web/reports/en && cp analysis/*.html web/reports/ && cp analysis/en/*.html web/reports/en/

# Web app → web/: Rust core as wasm (webcore/), UI in ui/ (Vue, Vite, Tailwind, KaTeX); Node on the host
web:
	$(RUN) sh -c 'cd webcore && cargo build --release --target wasm32-unknown-unknown \
	  && wasm-bindgen --target web --no-typescript --out-dir ../ui/src/wasm /target/wasm32-unknown-unknown/release/webcore.wasm \
	  && wasm-opt -Oz --strip-debug --strip-producers -o ../ui/src/wasm/webcore_bg.wasm ../ui/src/wasm/webcore_bg.wasm'
	cd ui && npm ci && npm test && rm -rf ../web/assets && npm run build

up:
	docker compose up -d

url:
	@docker compose logs tunnel | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -1

down:
	docker compose down
