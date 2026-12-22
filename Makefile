# All Rust runs in Docker (compose service `rust`); R/Quarto run on the host.
RUN  := docker compose run --rm rust
SEEDS := 1 2 3 4 5
# Public site repo: receives only web/, served by GitHub Pages at https://network.solytics.de
SITE_REPO ?= git@github.com:Solytics/network-success-sim-site.git

.PHONY: image test sim report voice web film publish up url down

image:
	docker compose --profile dev build

test:
	$(RUN) sh -c 'cargo test --release && cd webcore && cargo test --release'

sim:
	$(RUN) sh -c 'for s in $(SEEDS); do cargo run -q --release -- --seed $$s --out data/ba/nodes_seed$$s.csv; done \
	  && for m in ba er; do cargo run -q --release -- --model $$m --n 10000 --m 3 --seed 1 --edges data/metrics/$${m}_edges.csv; done \
	  && for s in $(SEEDS); do cargo run -q --release -- --model fitness --seed $$s --out data/fitness/nodes_seed$$s.csv; done \
	  && for m in ba er fitness; do for s in $(SEEDS); do cargo run -q --release -- --model $$m --n 10000 --m 3 --seed $$s \
	       --out data/robust/$${m}_nodes_seed$$s.csv --attack data/robust/$${m}_attack_seed$$s.csv; done; done \
	  && cargo run -q --release --bin spread \
	  && cargo run -q --release --bin film'

# Reports in German (analysis/*.qmd) and English (analysis/en/*.qmd); code in analysis/R/
# Only these reports are published; a stale or renamed one in analysis/ never reaches web/.
REPORTS := ba_powerlaw network_metrics fitness robustness spread

report:
	for r in $(REPORTS); do \
	  quarto render analysis/$$r.qmd && quarto render analysis/en/$$r.qmd || exit 1; done
	mkdir -p web/reports/en && for r in $(REPORTS); do cp analysis/$$r.html web/reports/ && cp analysis/en/$$r.html web/reports/en/ || exit 1; done

# Voice-over: narration texts from the film TOMLs, then Piper → web/film/audio/<lang>/<scene>.mp3 + durations.json.
# `make web` leaves web/film/ alone; run `make voice` before the site check.
voice:
	$(RUN) cargo run -q --release --bin film -- --narration film/narration
	docker compose run --rm voice

# Web app → web/: Rust core as wasm (webcore/), UI in ui/ (Vue, Vite, Tailwind, KaTeX); Node on the host.
# Then one prerendered index.html per URL + sitemap.xml, self-hosted MathJax for the reports, and the post-build check.
web:
	$(RUN) sh -c 'cd webcore && cargo build --release --target wasm32-unknown-unknown \
	  && wasm-bindgen --target web --no-typescript --out-dir ../ui/src/wasm /target/wasm32-unknown-unknown/release/webcore.wasm \
	  && wasm-opt -Oz --strip-debug --strip-producers -o ../ui/src/wasm/webcore_bg.wasm ../ui/src/wasm/webcore_bg.wasm'
	$(RUN) sh webcore/licenses.sh
	cd ui && npm ci && npm test && rm -rf ../web/assets ../web/mathjax && npm run build && node scripts/prerender.mjs \
	  && cp -r node_modules/mathjax/es5 ../web/mathjax && cp ../LICENSE ../web/LICENSE.txt && node scripts/licenses.mjs \
	  && node scripts/check-site.mjs

# The film as MP4 (1920×1080, 30 fps): records the built web/ in Chromium and lays the voice under it → film/virality.<lang>.mp4.
# Needs `make voice` and `make web` first; takes about the film's length per language.
film:
	docker compose --profile dev build film
	docker compose run --rm film de en

# Clean main at origin/main only; builds reports and app from an empty web/, then replaces the site
# repo's content with web/. Commits as Jens (GitHub noreply address), never the machine identity.
SITE_AUTHOR := -c user.name="Jens Laufer" -c user.email="2699798+jenslaufer@users.noreply.github.com"
publish:
	@test "$$(git rev-parse --abbrev-ref HEAD)" = main || { echo "publish: not on main" >&2; exit 1; }
	@test -z "$$(git status --porcelain)" || { echo "publish: working tree not clean" >&2; exit 1; }
	git fetch -q origin main
	@test "$$(git rev-parse HEAD)" = "$$(git rev-parse origin/main)" || { echo "publish: HEAD is not origin/main" >&2; exit 1; }
	find web -mindepth 1 ! -name .gitkeep -delete
	$(MAKE) report voice web
	cd ui && node scripts/check-site.mjs --strict
	set -e; tmp=$$(mktemp -d); trap 'rm -rf "$$tmp"' EXIT; \
	  git clone --depth 1 $(SITE_REPO) "$$tmp"; \
	  rsync -a --delete --exclude .git --exclude .gitkeep web/ "$$tmp"/; \
	  git -C "$$tmp" add -A; \
	  if git -C "$$tmp" diff --cached --quiet; then echo "publish: nothing changed"; exit 0; fi; \
	  git -C "$$tmp" $(SITE_AUTHOR) commit -q -m "Publish $$(git rev-parse --short HEAD)"; \
	  git -C "$$tmp" push origin HEAD:main

up:
	docker compose up -d

url:
	@docker compose logs tunnel | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -1

down:
	docker compose down
