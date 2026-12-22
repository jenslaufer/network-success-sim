// Writes web/third-party-licenses.txt: every crate in the wasm core (ui/licenses/, filled by `make web`
// in Docker from `cargo metadata`) and every npm package in the site, with its licence texts.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { cargoEntries, noticeText, npmNames, tooFewTexts } from '../src/lib/licenses.js'

const ui = new URL('../', import.meta.url)
// npm packages: their licence files; crates: everything webcore/licenses.sh copied (it picks the files)
const LICENCE_FILE = /^(licen[cs]e|copying|copyright|notice)/i
const readAll = (dir, keep) => (existsSync(dir) ? readdirSync(dir).filter(keep).sort().map((f) => readFileSync(new URL(f, dir), 'utf8')) : [])
const texts = (dir) => readAll(dir, (f) => LICENCE_FILE.test(f))

const meta = JSON.parse(readFileSync(new URL('licenses/cargo.json', ui), 'utf8'))
const crates = cargoEntries(meta).map((c) => ({ ...c, texts: readAll(new URL(`licenses/crates/${c.dir}/`, ui), () => true) }))

const modules = new URL('node_modules/', ui)
const read = (n) => (existsSync(new URL(`${n}/package.json`, modules)) ? JSON.parse(readFileSync(new URL(`${n}/package.json`, modules), 'utf8')) : null)
const root = JSON.parse(readFileSync(new URL('package.json', ui), 'utf8'))
// dev dependencies that ship anyway: MathJax (copied to web/mathjax), Tailwind (its CSS is in the bundle)
const npm = npmNames(read, [...Object.keys(root.dependencies), 'mathjax', 'tailwindcss']).map((n) => {
  const p = read(n)
  return { name: n, version: p.version, license: p.license ?? 'unknown', source: `https://www.npmjs.com/package/${n}/v/${p.version}`, authors: [p.author?.name ?? p.author].filter(Boolean), texts: texts(new URL(`${n}/`, modules)) }
})

// a broken copy step (no files found) would print placeholders only
if (tooFewTexts(crates)) throw new Error('licences: most crates have no licence text; did webcore/licenses.sh run?')
writeFileSync(new URL('../web/third-party-licenses.txt', ui), noticeText([...npm, ...crates]))
console.log(`licences: ${npm.length} npm packages, ${crates.length} crates`)
