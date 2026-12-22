# Third-party components

The site at https://network.solytics.de bundles or copies the components below. `make web` writes
every licence text into `web/third-party-licenses.txt` (served at `/third-party-licenses.txt`):
all crates compiled into the wasm core (`webcore/licenses.sh`, from `cargo metadata`) and all npm
packages in the build (`ui/scripts/licenses.mjs`). All are under permissive licences.

| Component | Use | Licence |
|---|---|---|
| [krABMaga](https://github.com/krABMaga/krABMaga) | agent-based model framework (Rust) | MIT |
| Rust crates of the wasm core (serde, rand, toml, wasm-bindgen, Bevy parts pulled by krABMaga, …) | compiled into `webcore_bg.wasm` | mostly MIT or Apache-2.0; also Zlib, BSD, Unicode-3.0, MPL-2.0 (chosen where dual-licensed with LGPL), CC0 |
| [Vue](https://vuejs.org) | web app | MIT |
| [d3-force](https://github.com/d3/d3-force) | network layout | ISC |
| [Observable Plot](https://observablehq.com/plot/) | charts | ISC |
| [KaTeX](https://katex.org) (incl. its fonts) | formulas in the app | MIT |
| [MathJax](https://www.mathjax.org) | formulas in the reports, copied to `/mathjax/` | Apache-2.0 |
| [IBM Plex Sans](https://github.com/IBM/plex) via Fontsource | typeface, self-hosted | SIL Open Font License 1.1 |
| [Quarto](https://quarto.org) HTML libraries (Bootstrap and others) | report pages | MIT and others, see the file headers in `web/reports/*_files/` |
| Piper voice [de_DE-thorsten-high](https://github.com/thorstenMueller/Thorsten-Voice) (Thorsten Müller) | German film narration | CC0 1.0 |
| Piper voice [en_GB-alba-medium](https://datashare.ed.ac.uk/handle/10283/3270) (CSTR, University of Edinburgh) | English film narration | CC BY 4.0, credited under the film player |

Build tools that do not ship with the site (Vite, Tailwind, Vitest, Piper, ffmpeg, Playwright, R and
its packages, Quarto itself) are not listed.
