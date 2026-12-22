// Writes web/third-party-licenses.txt: every crate in the wasm core (ui/licenses/, filled by `make web`
// in Docker from `cargo metadata`) and every npm package in the site, with its licence texts.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { cargoEntries, noticeText, npmNames } from '../src/lib/licenses.js'

const ui = new URL('../', import.meta.url)
const LICENCE_FILE = /^(licen[cs]e|copying|notice)/i
const texts = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => LICENCE_FILE.test(f)).sort().map((f) => readFileSync(new URL(f, dir), 'utf8')) : [])

const meta = JSON.parse(readFileSync(new URL('licenses/cargo.json', ui), 'utf8'))
const crates = cargoEntries(meta).map((c) => ({ ...c, texts: texts(new URL(`licenses/crates/${c.dir}/`, ui)) }))

const modules = new URL('node_modules/', ui)
const read = (n) => (existsSync(new URL(`${n}/package.json`, modules)) ? JSON.parse(readFileSync(new URL(`${n}/package.json`, modules), 'utf8')) : null)
const root = JSON.parse(readFileSync(new URL('package.json', ui), 'utf8'))
// MathJax is a dev dependency, but make web copies it into web/mathjax for the reports
const npm = npmNames(read, [...Object.keys(root.dependencies), 'mathjax']).map((n) => {
  const p = read(n)
  return { name: n, version: p.version, license: p.license ?? 'unknown', texts: texts(new URL(`${n}/`, modules)) }
})

writeFileSync(new URL('../web/third-party-licenses.txt', ui), noticeText([...npm, ...crates]))
console.log(`licences: ${npm.length} npm packages, ${crates.length} crates`)
