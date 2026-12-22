// Third-party licence notices for web/: the crates compiled into the wasm core and the npm packages
// bundled or copied into the site. Pure helpers; ui/scripts/licenses.mjs reads the files.

/** Registry crates of the resolve graph (`cargo metadata`), sorted; path crates are our own. */
export function cargoEntries(meta) {
  const resolved = new Set(meta.resolve.nodes.map((n) => n.id))
  return meta.packages
    .filter((p) => resolved.has(p.id) && p.source)
    .map((p) => ({ name: p.name, version: p.version, license: p.license ?? 'unknown', authors: p.authors ?? [], dir: p.manifest_path.split('/').at(-2), source: `https://crates.io/crates/${p.name}/${p.version}` }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))
}

/** Names of `roots` and everything they depend on; `read(name)` gives a package.json. */
export function npmNames(read, roots) {
  const seen = new Set()
  const walk = (n) => {
    if (seen.has(n)) return
    seen.add(n)
    Object.keys(read(n)?.dependencies ?? {}).forEach(walk)
  }
  roots.forEach(walk)
  return [...seen].sort()
}

/** One block per component; a licence text already printed is referred to by its first owner. */
export function noticeText(entries) {
  const first = new Map()
  const blocks = entries.map(({ name, version, license, authors = [], source, texts }) => {
    const head = `${name} ${version} (${license})${source ? `\nSource: ${source}` : ''}`
    if (!texts.length) {
      const by = authors.length ? `Copyright: ${authors.join(', ')}. ` : ''
      return `${head}\n${by}No licence file shipped; licensed under ${license}. The standard texts of these licences are printed with other components in this file and at https://spdx.org/licenses/.`
    }
    const body = texts.map((t) => {
      if (first.has(t)) return `Same licence text as ${first.get(t)}.`
      first.set(t, `${name} ${version}`)
      return t.trim()
    })
    return `${head}\n${body.join('\n\n')}`
  })
  return `Third-party software in this site, with its licences.\n\n${blocks.join(`\n\n${'-'.repeat(72)}\n\n`)}\n`
}

/** True when most crates came without a licence text: the copy step (webcore/licenses.sh) likely did not run. */
export const tooFewTexts = (crates) => crates.filter((c) => c.texts.length).length < crates.length / 2
