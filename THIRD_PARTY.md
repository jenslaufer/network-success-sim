# Third-party components

The site at https://network.solytics.de bundles or copies the components below. `make web` writes
the licence notices into `web/third-party-licenses.txt` (served at `/third-party-licenses.txt`):
all crates compiled into the wasm core (`webcore/licenses.sh`, from `cargo metadata`) and all npm
packages in the build (`ui/scripts/licenses.mjs`), each with its source address and the licence and
copyright files it ships. Some crates ship none; for those the file names authors and licence, and the
standard texts appear with other components.

All are permissive, except `priority-queue` (MPL-2.0, a file-level copyleft; its source is on
crates.io, linked in the notice, and we did not change it) and the font licences (OFL-1.1, Ubuntu Font
Licence) of fonts bundled by a crate.

| Component | Use | Licence |
|---|---|---|
| [krABMaga](https://github.com/krABMaga/krABMaga) | agent-based model framework (Rust) | MIT |
| Rust crates of the wasm core (serde, rand, toml, wasm-bindgen, Bevy and egui parts pulled by krABMaga, …) | compiled into `webcore_bg.wasm` | mostly MIT or Apache-2.0; also MIT-0, Zlib, BSD, Unicode-3.0, CC0, OFL-1.1 and Ubuntu Font Licence (bundled fonts), MPL-2.0 (chosen where dual-licensed with LGPL) |
| [Vue](https://vuejs.org) | web app | MIT |
| [d3-force](https://github.com/d3/d3-force) | network layout | ISC |
| [Observable Plot](https://observablehq.com/plot/) | charts | ISC |
| [KaTeX](https://katex.org) (incl. its fonts) | formulas in the app | MIT |
| [MathJax](https://www.mathjax.org) | formulas in the reports, copied to `/mathjax/` | Apache-2.0 |
| [IBM Plex Sans](https://github.com/IBM/plex) via Fontsource | typeface, self-hosted | SIL Open Font License 1.1 |
| [Tailwind CSS](https://tailwindcss.com) | its base and utility CSS is in the bundle | MIT |
| [Quarto](https://quarto.org) HTML libraries (Bootstrap, MIT, and others) | embedded into each report page (`embed-resources`) | MIT and others; not in `/third-party-licenses.txt` |
| Piper voice [de_DE-thorsten-high](https://github.com/thorstenMueller/Thorsten-Voice) (Thorsten Müller) | German film narration | CC0 1.0 |
| Piper voice [en_GB-alba-medium](https://datashare.ed.ac.uk/handle/10283/3270) (CSTR, University of Edinburgh) | English film narration | CC BY 4.0, credited under the film player |

Build tools that do not ship with the site (Vite, Vitest, Piper, ffmpeg, Playwright, R and
its packages, Quarto itself) are not listed.
