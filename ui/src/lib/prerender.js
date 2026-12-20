// Static HTML per URL: the chapter's real text inside the mount element, read by crawlers and
// readers without JavaScript; the app mounts over it. Pure; scripts/prerender.mjs writes web/.
import { LANGS, LEGAL, M, MODEL_IDS, N, UI, VOICE_LICENCE, escape as e, fill, paragraphs, rich, siteHref, volume2Href } from '../content.js'
import { lawChapters } from './story.js'
import { headTags, pageMeta, pages, reportPaths, sitemap } from './site.js'
import { tableRows } from './structures.js'
export { structureFacts } from './structures.js'

export const SEED = 1
const MOUNT = '<div id="app"></div>'

/** One fixed-seed run per model to completion: lang -> model -> metric -> live numbers. */
export function siteFacts(Sim, metrics, seed = SEED) {
  const out = Object.fromEntries(LANGS.map((l) => [l, {}]))
  for (const model of MODEL_IDS) {
    const sim = new Sim(model, N, M, seed)
    while (!sim.step(1000));
    for (const l of LANGS) out[l][model] = Object.fromEntries(metrics.map((id) => [id, JSON.parse(sim.facts(id, l))]))
    sim.free()
  }
  return out
}

const LINK = 'ix underline decoration-hair underline-offset-4 hover:decoration-ink'
const ROW = 'ix -mx-2 flex h-12 items-center justify-between border-t border-hair px-2 text-ui font-medium hover:bg-surface'
const a = (href, text, cls = LINK, extra = '') => `<a href="${e(href)}"${extra} class="${cls}">${text}</a>`
const row = (href, text) => a(href, `<span>${e(text)}</span><span aria-hidden="true">›</span>`, ROW)
const tour = (lang, n) => `/${lang}/tour/${n}/`

function header(p, ui) {
  const other = p.lang === 'de' ? 'en' : 'de'
  const swap = p.canonical.replace(/^\/\w+\//, `/${other}/`)
  return `<header class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-hair py-4">
  ${a(tour(p.lang, 1), e(ui.title), `${LINK} text-ui font-semibold tracking-tight`)}
  <nav aria-label="${e(ui.mode)}" class="flex gap-4 text-ui font-medium">
    ${a(tour(p.lang, 1), e(ui.tour))}
    ${a(`/${p.lang}/explore/`, e(ui.explore))}
    ${a(`/${p.lang}/structures/random/`, e(ui.structures))}
    ${a(`/${p.lang}/spreading/random/`, e(ui.spreading))}
    ${a(`/${p.lang}/film/`, e(ui.film))}
    ${a(volume2Href(p.lang), e(ui.volume2), LINK)}
    ${a(swap, e(ui.otherLang), LINK, ` hreflang="${other}" lang="${other}"`)}
  </nav>
</header>`
}

const takeaway = (ui, text) => `<aside class="mt-8 border-t-2 border-ink pt-4">
  <p class="caps text-note font-semibold">${e(ui.forYou)}</p>
  <p class="mt-2 text-takeaway font-medium tracking-tight">${e(text)}</p>
</aside>`
const source = (ui, text, cls = 'mt-6') => `<p class="${cls} text-note text-muted">${e(ui.source)}: ${e(text)}</p>`

function chapterBody(p, { ui, t, facts, total, seen }) {
  const n = p.route.chapter
  const c = t.story[n - 1]
  const head = `<p class="tnum text-note font-medium tracking-label text-muted">${n} / ${total}</p>
<h1 class="mt-2 text-h3 font-semibold tracking-head lg:text-h2">${e(c.title)}</h1>
<p class="mt-4 text-lead text-ink2">${e(c.lead)}</p>`
  let main
  if (c.metric) {
    const m = t.metrics[c.metric]
    const f = facts[c.model][c.metric]
    const report = (c.model === 'fitness' && m.maths.fitness_link) || m.maths.link
    main = `<p class="tnum mt-8 border-t border-ink pt-6 text-lead font-semibold leading-snug tracking-tight">${e(fill(m.everyday.headline, f))}</p>
${paragraphs(fill(m.everyday[c.model], f)).map((x, i) => `<p class="tnum ${i ? 'mt-4' : 'mt-8'} text-body">${rich(x)}</p>`).join('\n')}
${takeaway(ui, c.takeaway)}
<nav class="mt-8 flex flex-col border-b border-hair">
  ${(c.laws ?? []).map((l) => row(`${tour(p.lang, total)}#law-${l}`, ui.lawLink.replace('{n}', l))).join('\n  ')}
  ${row(siteHref(report), ui.report)}
</nav>
${source(ui, c.source)}`
  } else {
    const laws = t.laws.map((law, i) => {
      const back = (seen[i + 1] ?? []).map((ch) => a(tour(p.lang, ch), `${e(ui.seenIn)} ${ch} ›`)).join(' ')
      return `<li id="law-${i + 1}" class="grid grid-cols-[2.5rem_1fr] border-t border-hair py-6 first:border-ink">
  <span class="tnum text-h3 font-light" aria-hidden="true">${i + 1}</span>
  <div>
    <h2 class="text-lead font-semibold leading-snug tracking-tight">${e(law.short)}</h2>
    <p class="mt-2 text-body">→ ${e(law.takeaway)}</p>
    ${back ? `<p class="mt-3 flex flex-wrap gap-x-4 text-ui font-medium">${back}</p>` : ''}
    ${source(ui, law.source, 'mt-2')}
  </div>
</li>`
    })
    main = `<ol class="mt-8 flex flex-col">\n${laws.join('\n')}\n</ol>
${takeaway(ui, c.takeaway)}
<nav class="mt-8 flex flex-col border-b border-hair">
  ${row(`/${p.lang}/explore/`, ui.exploreOwn)}
  ${row(ui.reportsHref, ui.reports)}
</nav>
${source(ui, c.source)}`
  }
  const prev = n > 1 ? a(tour(p.lang, n - 1), `‹ ${e(ui.back)}`, LINK, ' rel="prev"') : '<span></span>'
  const next = n < total ? a(tour(p.lang, n + 1), `${e(ui.next)} ›`, LINK, ' rel="next"') : a(`/${p.lang}/explore/`, `${e(ui.explore)} ›`)
  return `<article class="pt-8">\n${head}\n${main}\n</article>
<nav aria-label="${e(ui.tour)}" class="mt-12 flex justify-between border-t border-hair pt-6 text-btn font-semibold">${prev}${next}</nav>`
}

function exploreBody(p, { ui, t, metrics }) {
  const rules = MODEL_IDS.map((m) => `<div><dt class="font-semibold">${e(ui.rules[m])}</dt><dd class="text-ink2">${e(ui.science[m])}</dd></div>`)
  const qs = metrics.map((id) => `<li>${a(`/${p.lang}/explore/#ba/${id}`, e(t.metrics[id].everyday.question))}</li>`)
  return `<article class="pt-8">
<h1 class="text-h3 font-semibold tracking-head lg:text-h2">${e(ui.exploreTitle)}</h1>
<p class="mt-4 text-lead text-ink2">${e(ui.exploreLead)}</p>
<h2 class="caps mt-8 border-t border-ink pt-4 text-note font-semibold">${e(ui.rule)}</h2>
<dl class="mt-4 flex flex-col gap-4 text-body">${rules.join('')}</dl>
<h2 class="caps mt-8 border-t border-ink pt-4 text-note font-semibold">${e(ui.question)}</h2>
<ul class="mt-4 flex flex-col gap-2 text-body">${qs.join('')}</ul>
<nav class="mt-8 flex flex-col border-b border-hair">
  ${row(tour(p.lang, 1), ui.tour)}
  ${row(tour(p.lang, t.story.length), ui.lawsLink)}
  ${row(ui.reportsHref, ui.reports)}
</nav>
</article>`
}

/** The comparison table: kinds as columns, the page's own kind highlighted. */
function structureTable(p, { ui, t, structures }) {
  const kinds = t.structures.map((k) => k.id)
  const own = kinds.indexOf(p.route.kind)
  const cell = (v, i) => `<td class="tnum px-1 py-2 text-right${i === own ? ' bg-surface font-semibold' : ''}">${e(v)}</td>`
  const rows = tableRows(ui, structures, kinds).map(
    (r) => `<tr class="border-t border-hair"><th scope="row" class="py-2 pr-2 text-left font-medium" title="${e(r.help)}">${e(r.label)}</th>${r.values.map(cell).join('')}</tr>`,
  )
  const head = t.structures.map((k, i) => `<th scope="col" class="min-w-14 hyphens-auto px-1 pb-2 text-right font-semibold${i === own ? ' bg-surface' : ''}">${e(k.name)}</th>`)
  return `<div class="mt-8 overflow-x-auto"><table class="w-full border-b border-hair text-note">
<caption class="caption-bottom pt-2 text-left text-muted">${e(ui.tableCaption)}</caption>
<thead><tr><td></td>${head.join('')}</tr></thead>
<tbody>${rows.join('')}</tbody>
</table></div>`
}

function structureBody(p, ctx) {
  const { ui, t } = ctx
  const k = t.structures.find((x) => x.id === p.route.kind)
  const nav = t.structures.map((x) => a(`/${p.lang}/structures/${x.id}/`, e(x.name), LINK, x.id === k.id ? ' aria-current="page"' : ''))
  const section = (title, text) => `<h2 class="caps mt-8 border-t border-ink pt-4 text-note font-semibold">${e(title)}</h2>\n<p class="mt-3 text-body">${e(text)}</p>`
  return `<article class="pt-8">
<nav aria-label="${e(ui.kind)}" class="flex flex-wrap gap-x-4 gap-y-2 text-ui font-medium">${nav.join('')}</nav>
<p class="mt-6 text-note font-medium tracking-label text-muted">${e(k.science)}</p>
<h1 class="mt-2 text-h3 font-semibold tracking-head lg:text-h2">${e(k.name)}</h1>
<p class="mt-4 text-lead text-ink2">${e(k.lead)}</p>
${structureTable(p, ctx)}
${section(ui.how, k.how)}
${section(ui.numbers, k.numbers)}
${section(ui.where, k.where)}
${takeaway(ui, k.takeaway)}
<nav class="mt-8 flex flex-col border-b border-hair">
  ${row(`/${p.lang}/spreading/${k.id}/`, ui.spreadLink)}
  ${row(tour(p.lang, 1), ui.tour)}
  ${row(`/${p.lang}/explore/`, ui.exploreOwn)}
</nav>
${source(ui, k.source)}
</article>`
}

/** Spreading: controls are live only in the app; the page names them and carries lead, takeaway, report and source. */
function spreadingBody(p, { ui, t }) {
  const s = t.spread
  const nav = t.structures.map((x) => a(`/${p.lang}/spreading/${x.id}/`, e(x.name), LINK, x.id === p.route.kind ? ' aria-current="page"' : ''))
  const k = t.structures.find((x) => x.id === p.route.kind)
  const item = (label, help) => `<li><span class="font-semibold">${e(label)}</span>${help ? ` <span class="text-ink2">${e(help)}</span>` : ''}</li>`
  return `<article class="pt-8">
<nav aria-label="${e(ui.kind)}" class="flex flex-wrap gap-x-4 gap-y-2 text-ui font-medium">${nav.join('')}</nav>
<h1 class="mt-6 text-h3 font-semibold tracking-head lg:text-h2">${e(k.name)} – ${e(s.title)}</h1>
<p class="mt-4 text-lead text-ink2">${e(s.lead)}</p>
<ul class="mt-6 flex flex-col gap-4 text-body">
${[item(s.p_label), item(s.theta_label, s.theta_help.join(' · ')), item(s.d_label), item(ui.seedFrom, Object.values(s.roles).join(' · ')), item(s.reach_label)].join('\n')}
</ul>
<p class="mt-6 text-body">${e(s.seed_note)} ${e(s.tap_hint)}</p>
${takeaway(ui, s.takeaway)}
<nav class="mt-8 flex flex-col border-b border-hair">
  ${row(siteHref(s.report_link), ui.report)}
  ${row(`/${p.lang}/structures/${k.id}/`, ui.structures)}
  ${row(`/${p.lang}/film/`, s.film_link)}
</nav>
${source(ui, s.source)}
</article>`
}

/** Film: the transcript of every scene (title, narration, insight, sources with DOI links), the closing links and the voice credit. */
function filmBody(p, { ui, t }) {
  const f = t.film
  const reality = (r) => `<li>${r.figure ? `<span class="tnum font-semibold">${e(r.figure)}</span> ` : ''}${e(r.label)} – ${a(`https://doi.org/${r.doi}`, e(r.source))}</li>`
  const scene = (s) => `<section id="scene-${e(s.id)}" class="mt-8 border-t border-ink pt-4">
<h3 class="text-lead font-semibold leading-snug tracking-tight">${e(s.title)}</h3>
${s.narration.map((x) => `<p class="mt-3 text-body">${e(x)}</p>`).join('\n')}
<p class="mt-3 text-body font-semibold">${e(s.insight)}</p>
${s.reality.length ? `<ul class="mt-3 flex flex-col gap-1 text-note text-ink2">${s.reality.map(reality).join('')}</ul>` : ''}
</section>`
  return `<article class="pt-8">
<h1 class="text-h3 font-semibold tracking-head lg:text-h2">${e(f.title)}</h1>
<p class="mt-4 text-lead text-ink2">${e(f.lead)}</p>
<div id="film" class="mt-6"></div>
<h2 class="caps mt-8 border-t border-ink pt-4 text-note font-semibold">${e(ui.transcript)}</h2>
${f.scenes.map(scene).join('\n')}
<nav class="mt-8 flex flex-col border-b border-hair">
  ${f.closing_links.map((l) => row(siteHref(l.href), l.label)).join('\n  ')}
</nav>
<p class="mt-6 text-note text-muted">${e(ui.voiceCredit)} ${a(VOICE_LICENCE, e(ui.voiceLicence))}</p>
</article>`
}

/** The mount element's content for one page. `texts`, `facts`: per language. */
export function pageBody(p, { texts, facts, metrics, structures }) {
  const ctx = { ui: UI[p.lang], t: texts[p.lang], facts: facts[p.lang], metrics, structures, total: texts[p.lang].story.length, seen: lawChapters(texts[p.lang].story) }
  const inner = { tour: chapterBody, explore: exploreBody, structures: structureBody, spreading: spreadingBody, film: filmBody }[p.route.mode](p, ctx)
  const footer = `<footer class="mt-12 text-note text-muted">${a(LEGAL.imprint, e(ctx.ui.imprint))} <span aria-hidden="true">·</span> ${a(LEGAL.privacy, e(ctx.ui.privacy))}</footer>`
  return `<div class="mx-auto box-content max-w-prose px-6 pb-16 lg:px-10">\n${header(p, ctx.ui)}\n<main>\n${inner}\n</main>\n${footer}\n</div>`
}

/** The built index.html with language, head lines and mount content filled in. */
export function renderPage(template, { lang, head, body }) {
  if (!template.includes(MOUNT)) throw new Error(`template has no empty mount element ${MOUNT}: run vite build first`)
  return template
    .replace(/<html lang="[^"]*">/, () => `<html lang="${lang}">`)
    .replace(/<title>[\s\S]*?<\/title>/, () => head)
    .replace(MOUNT, () => `<div id="app">${body}</div>`)
}

/** Every file to write into web/: [{file, content}], paths relative to web/. */
export function buildSite({ template, texts, facts, metrics, structures, kinds }) {
  const opts = { chapters: texts.en.story.length, models: MODEL_IDS, metrics, langs: LANGS, kinds }
  const ps = pages(opts)
  const files = ps.map((p) => {
    const ui = UI[p.lang]
    const head = headTags(pageMeta(p, { ui, texts: texts[p.lang] }), ui)
    return { file: `${p.path.slice(1)}index.html`, content: renderPage(template, { lang: p.lang, head, body: pageBody(p, { texts, facts, metrics, structures }) }) }
  })
  const own = ps.filter((p) => p.path === p.canonical).map((p) => p.path)
  files.push({ file: 'sitemap.xml', content: sitemap([...own, ...reportPaths()]) })
  return files
}
