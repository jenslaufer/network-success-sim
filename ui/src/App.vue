<script setup>
// Tour or Explore over one growing network, Structures over four finished ones, or Spreading: an idea on one of them. The URL path names
// language and state (/en/tour/3/, /de/explore/#ba/distance, /de/structures/small-world/, /de/spreading/random/); completed
// runs are kept per rule for the compare strip.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, watchEffect } from 'vue'
import { LANGS, MODEL_IDS, UI, VOICE_LICENCE, fill, loadKinds, loadMetrics, loadTexts, siteHref } from './content.js'
import { spread_roles, structure } from './wasm/webcore.js'
import { structureFacts } from './lib/structures.js'
import { parseUrl, toPath } from './lib/route.js'
import { pageTitle } from './lib/site.js'
import { compareEntry, compareRows } from './lib/compare.js'
import { lawChapters } from './lib/story.js'
import { cumulative, runLabel, startInfo } from './lib/spread.js'
import { loadDurations } from './lib/film.js'
import { useGrowth } from './composables/useGrowth.js'
import { usePersisted } from './composables/usePersisted.js'
import { useSpread } from './composables/useSpread.js'
import { useStructure } from './composables/useStructure.js'
import AppHeader from './components/AppHeader.vue'
import NetworkView from './components/NetworkView.vue'
import NetworkBar from './components/NetworkBar.vue'
import TourCard from './components/TourCard.vue'
import ExploreCard from './components/ExploreCard.vue'
import StructureCard from './components/StructureCard.vue'
import SpreadControls from './components/SpreadControls.vue'
import ReachChart from './components/ReachChart.vue'
import TourNav from './components/TourNav.vue'
import LegalLinks from './components/LegalLinks.vue'
import RowLink from './components/RowLink.vue'
import FilmView from './components/FilmView.vue'
import FilmTranscript from './components/FilmTranscript.vue'

const TEXTS = loadTexts()
const METRICS = loadMetrics()
const KINDS = loadKinds()
const MODES = ['tour', 'explore', 'structures', 'spreading', 'film']
const ROLES = JSON.parse(spread_roles())
const TOTAL = TEXTS.en.story.length
const SEEN = lawChapters(TEXTS.en.story)
const OPTS = { chapters: TOTAL, laws: TEXTS.en.laws.length, models: MODEL_IDS, metrics: METRICS, langs: LANGS, kinds: KINDS }

// ?record=1: the film alone, for `make film` (read before the URL is normalised)
const RECORD = new URLSearchParams(location.search).get('record') === '1'
const lang = usePersisted('lang', navigator.language.startsWith('de') ? 'de' : 'en', (l) => LANGS.includes(l))
const mode = usePersisted('mode', 'tour', (m) => MODES.includes(m))
const chart = usePersisted('chart', false, (b) => typeof b === 'boolean')
const maths = usePersisted('maths', false, (b) => typeof b === 'boolean')
const ui = computed(() => UI[lang.value])
const texts = computed(() => TEXTS[lang.value])

// --- route ---
const FALLBACK = { tour: { mode: 'tour', chapter: 1 }, explore: { mode: 'explore', model: 'ba', metric: 'degree' }, structures: { mode: 'structures', kind: KINDS[0] }, spreading: { mode: 'spreading', kind: KINDS[0] }, film: { mode: 'film' } }
const fallback = () => FALLBACK[mode.value]
// the path's language wins over the stored one; `/` and old hash links get the full path
const route = ref(null)
function writeUrl(push) {
  const target = toPath(lang.value, route.value)
  if (location.pathname + location.hash !== target) history[push ? 'pushState' : 'replaceState'](null, '', target)
}
function readUrl() {
  const u = parseUrl(location.pathname, location.hash, OPTS)
  if (u.lang) lang.value = u.lang
  route.value = u.route ?? fallback()
  writeUrl(false)
}
readUrl()
const go = (r) => {
  route.value = r
  writeUrl(true)
}
const switchLang = () => {
  lang.value = lang.value === 'de' ? 'en' : 'de'
  writeUrl(true)
}
const last = { tour: FALLBACK.tour, explore: null, structures: FALLBACK.structures, spreading: FALLBACK.spreading, film: FALLBACK.film }
watch(route, (r) => {
  mode.value = r.mode
  last[r.mode] = r
}, { immediate: true })

const tour = computed(() => route.value.mode === 'tour')
const shapes = computed(() => route.value.mode === 'structures')
const spreading = computed(() => route.value.mode === 'spreading')
const chapter = computed(() => (tour.value ? texts.value.story[route.value.chapter - 1] : null))
const kind = computed(() => (shapes.value ? texts.value.structures.find((k) => k.id === route.value.kind) : null))
const model = computed(() => (tour.value ? chapter.value.model : (route.value.model ?? null))) // null: structures
const metric = computed(() => (tour.value ? chapter.value.metric : (route.value.metric ?? null))) // null: laws chapter, structures
const t = computed(() => metric.value && texts.value.metrics[metric.value])
const film = computed(() => route.value.mode === 'film')
// scene lengths come from the rendered audio (make voice); without them the page keeps the transcript, no player
const durations = shallowRef(null)
let asked = false
watch(film, (on) => {
  if (!on || asked) return
  asked = true
  loadDurations().then((d) => (durations.value = d), (err) => console.error(`film: no player, ${err.message}`))
}, { immediate: true })
const mark = computed(() => (tour.value ? chapter.value.mark : shapes.value ? kind.value.mark : spreading.value || film.value ? 'none' : (t.value.everyday.mark ?? 'none')))

function switchMode(m) {
  if (m === route.value.mode) return
  if (m === 'explore') go(last.explore ?? { mode: 'explore', model: model.value ?? 'ba', metric: metric.value ?? 'degree' })
  else go(last[m])
}
const toChapter = (c) => go({ mode: 'tour', chapter: Math.min(Math.max(c, 1), TOTAL) })
function next() {
  if (route.value.chapter === TOTAL) switchMode('explore')
  else toChapter(route.value.chapter + 1)
}

// --- growth, live numbers, stored results ---
const results = shallowRef({}) // rule -> lang -> metric -> facts of its last completed run
const growth = useGrowth({ onComplete: keep })
const { graph, running, complete } = growth
function keep(m) {
  const r = Object.fromEntries(LANGS.map((l) => [l, Object.fromEntries(METRICS.map((id) => [id, growth.facts(id, l)]))]))
  results.value = { ...results.value, [m]: r }
}
// a visit to Structures keeps the run: only a different rule starts a new one
let grown = null
watch(model, (m) => m && m !== grown && growth.start((grown = m)), { immediate: true })

// --- structures: the one on screen is drawn link by link; the table holds all four ---
const shape = useStructure()
// leaving the tour pauses its growth; coming back restores play or pause as it was
let paused = false
watch(() => shapes.value || spreading.value, (on) => {
  if (on) {
    paused = !growth.running.value
    growth.running.value = false
  } else {
    growth.running.value = !paused
  }
})
watch(shapes, (on) => on || (shape.running.value = false)) // nothing to draw off screen

// --- spreading: the finished network is there at once; a run is coloured round by round ---
const sp = useSpread()
const spreadTexts = computed(() => texts.value.spread)
watch(() => spreading.value && route.value.kind, (k) => (k ? sp.start(k) : sp.reset()), { immediate: true })
// the run on screen (still growing while it plays) first, then the earlier ones
const reachRuns = computed(() => {
  const r = sp.result.value
  if (!r || !spreading.value) return sp.history.value
  const playing = sp.round.value < r.per_round.length - 1
  if (!playing) return sp.history.value
  const curve = cumulative(r.per_round).slice(0, sp.round.value + 1)
  return [{ ...sp.current.value, curve }, ...sp.history.value]
})
// the table's numbers: built once, on the first visit (four networks, all-pairs distances)
let fixed = null
watch(() => shapes.value && route.value.kind, (k) => k && shape.start(k), { immediate: true })
const shapeFacts = computed(() => {
  if (!shapes.value) return null
  fixed ??= structureFacts(structure, KINDS)
  return shape.data.value ? { ...fixed, [route.value.kind]: shape.data.value.facts } : fixed
})

// what the network panel shows
const net = computed(() =>
  spreading.value
    ? { graph: sp.graph.value, complete: true }
    : shapes.value
    ? { graph: shape.graph.value, running: shape.running.value, complete: shape.complete.value, toggle: () => (shape.running.value = !shape.running.value), again: shape.again }
    : { graph: graph.value, running: running.value, complete: complete.value, toggle: () => (running.value = !running.value), again: () => growth.start(model.value) },
)

// the core is not reactive; `tick` says when its numbers moved
const facts = computed(() => (growth.tick.value, growth.facts(metric.value ?? 'degree', lang.value)))
const series = computed(() => (growth.tick.value, chart.value && metric.value ? growth.series(metric.value) : null))
const rows = computed(() => {
  if (!t.value) return []
  const e = t.value.everyday
  const stored = Object.fromEntries(Object.entries(results.value).map(([m, r]) => [m, compareEntry(e, r[lang.value][metric.value])]))
  return compareRows(stored, model.value, compareEntry(e, facts.value), MODEL_IDS)
})
const headline = computed(() => (film.value ? texts.value.film.title : spreading.value ? spreadTexts.value.title : shapes.value ? kind.value.lead : t.value ? fill(t.value.everyday.headline, facts.value) : chapter.value.title))
const netLabel = computed(() => `${ui.value.network.replace('{n}', net.value.graph?.n ?? 0)} ${headline.value}`)
const announce = ref('')
watch(() => net.value.complete, (c) => (announce.value = c ? headline.value : ''))

// --- scrolling and keys ---
const scroller = ref(null)
const cardScroll = ref(null)
const card = ref(null)
const toLaw = (n) => go({ mode: 'tour', chapter: TOTAL, law: n })
// a law in the URL (/en/tour/6/#law-2) scrolls to it, else the card starts at its top
async function place() {
  await nextTick()
  const law = route.value.law && document.getElementById(`law-${route.value.law}`)
  if (law) return law.scrollIntoView({ block: 'start' })
  // phone: card top just under the sticky network; desktop: the card column's own scroll
  const top = card.value?.offsetTop - (scroller.value?.firstElementChild?.offsetHeight ?? 0)
  if (scroller.value && scroller.value.scrollTop > top) scroller.value.scrollTop = Math.max(top, 0)
  if (cardScroll.value) cardScroll.value.scrollTop = 0
}
watch(route, place)
function onKey(e) {
  if (!tour.value || e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
  if (e.key === 'ArrowRight' && route.value.chapter < TOTAL) toChapter(route.value.chapter + 1)
  if (e.key === 'ArrowLeft') toChapter(route.value.chapter - 1)
}
onMounted(() => {
  place()
  addEventListener('popstate', readUrl)
  addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  removeEventListener('popstate', readUrl)
  removeEventListener('keydown', onKey)
})
watchEffect(() => {
  document.documentElement.lang = lang.value
  document.title = pageTitle(ui.value, texts.value, route.value)
})
</script>

<template>
  <!-- record mode never shows the site: a blank page until durations.json is in -->
  <template v-if="film && RECORD">
    <FilmView v-if="durations" :key="lang" record :lang="lang" :ui="ui" :texts="texts" :durations="durations[lang]" />
  </template>
  <div v-else class="flex h-dvh flex-col overflow-x-clip">
    <button class="ix sr-only z-50 bg-ink px-4 py-2 text-paper focus:not-sr-only focus:absolute focus:left-2 focus:top-2" @click="card?.focus()">
      {{ ui.skip }}
    </button>
    <AppHeader :ui="ui" :lang="lang" :mode="route.mode" @mode="switchMode" @lang="switchLang" />

    <main v-if="film" class="scroll-quiet min-h-0 flex-1 overflow-y-auto">
      <FilmView v-if="durations" :key="lang" :lang="lang" :ui="ui" :texts="texts" :durations="durations[lang]" />
      <article ref="card" tabindex="-1" class="mx-auto box-content max-w-prose px-6 pb-8 pt-8 outline-none lg:px-10">
        <h2 class="text-h3 font-semibold tracking-head lg:text-h2">{{ texts.film.title }}</h2>
        <p class="mt-4 text-lead text-ink2">{{ texts.film.lead }}</p>
        <FilmTranscript :film="texts.film" :ui="ui" />
        <nav class="mt-8 flex flex-col border-b border-hair">
          <RowLink v-for="l in texts.film.closing_links" :key="l.href" :href="siteHref(l.href)">{{ l.label }}</RowLink>
        </nav>
        <p class="mt-6 text-note text-muted">{{ ui.voiceCredit }} <a :href="VOICE_LICENCE" class="ix underline decoration-hair underline-offset-4 hover:text-ink">{{ ui.voiceLicence }}</a></p>
      </article>
      <LegalLinks :ui="ui" class="mx-auto box-content max-w-prose px-6 pb-8 lg:px-10" />
    </main>
    <main v-else ref="scroller" class="scroll-quiet relative min-h-0 flex-1 overflow-y-auto overflow-x-clip wide:flex wide:overflow-hidden">
      <section class="sticky top-0 z-10 flex h-[42svh] flex-col border-b border-hair bg-paper md:h-[45svh] wide:static wide:h-auto wide:min-w-0 wide:flex-1 wide:border-b-0">
        <div class="relative min-h-0 flex-1">
          <p v-if="spreading && sp.result.value" class="caps tnum pointer-events-none absolute right-3 top-2 z-10 bg-paper/85 px-2 py-1 text-note font-semibold">
            {{ spreadTexts.reach_label }}<span class="ml-2 text-ink">{{ new Intl.NumberFormat(ui.locale, { style: 'percent', maximumFractionDigits: 0 }).format(sp.reach.value) }}</span>
          </p>
          <p v-if="spreading && !sp.result.value" class="pointer-events-none absolute inset-x-3 top-2 z-10 bg-paper/85 px-2 py-1 text-center text-ui font-semibold">{{ ui.pickHint }}</p>
          <p v-if="spreading && sp.result.value && sp.graph.value" class="tnum pointer-events-none absolute bottom-2 left-3 z-10 bg-paper/85 px-2 py-1 text-note font-medium">{{ startInfo(sp.graph.value.degrees, sp.dot.value, ui) }}</p>
          <NetworkView :graph="net.graph" :mark="mark" :complete="net.complete" :ui="ui" :label="netLabel" :states="spreading ? sp.states.value : null" @pick="spreading && sp.seedAt($event)" />
        </div>
        <NetworkBar
          v-if="!spreading"
          :ui="ui"
          :model="net.graph?.model"
          :mark="mark"
          :running="net.running"
          :complete="net.complete"
          :graph="net.graph"
          @toggle="net.toggle()"
          @again="net.again()"
        />
      </section>

      <aside class="wide:flex wide:w-(--card-w) wide:shrink-0 wide:flex-col wide:border-l wide:border-hair">
        <div ref="cardScroll" class="scroll-quiet wide:min-h-0 wide:flex-1 wide:overflow-y-auto">
          <article ref="card" tabindex="-1" class="mx-auto box-content max-w-prose px-6 pb-12 pt-8 outline-none wide:max-w-none lg:px-10 lg:pt-10">
            <TourCard
              v-if="tour"
              v-model:chart="chart"
              v-model:maths="maths"
              :ui="ui"
              :texts="texts"
              :chapter="chapter"
              :n="route.chapter"
              :total="TOTAL"
              :model="model"
              :facts="facts"
              :series="series"
              :rows="rows"
              :seen="SEEN"
              @law="toLaw"
              @chapter="toChapter"
              @explore="switchMode('explore')"
            />
            <StructureCard
              v-else-if="shapes"
              :ui="ui"
              :kinds="texts.structures"
              :kind="route.kind"
              :facts="shapeFacts"
              :charts="shape.complete.value ? shape.data.value?.charts : null"
              @kind="(k) => go({ mode: 'structures', kind: k })"
              @tour="switchMode('tour')"
              @explore="switchMode('explore')"
              @spread="go({ mode: 'spreading', kind: route.kind })"
            />
            <div v-else-if="spreading">
              <h2 class="text-h3 font-semibold tracking-head lg:text-h2">{{ spreadTexts.title }}</h2>
              <p class="mt-4 text-lead text-ink2">{{ spreadTexts.lead }}</p>
              <SpreadControls
                class="mt-6"
                :ui="ui"
                :t="spreadTexts"
                :kinds="texts.structures"
                :kind="route.kind"
                :roles="ROLES"
                :role="sp.role.value"
                :by-role="sp.byRole.value"
                :p="sp.p.value"
                :theta="sp.theta.value"
                :d="sp.d.value"
                @kind="(k) => go({ mode: 'spreading', kind: k })"
                @update:p="(v) => (sp.p.value = v)"
                @update:theta="(v) => (sp.theta.value = v)"
                @update:d="(v) => (sp.d.value = v)"
                @role="sp.seedRole"
              />
              <ReachChart class="mt-8 border-t border-ink pt-4" :runs="reachRuns" :n="sp.graph.value?.n" :ui="ui" :title="spreadTexts.reach_label" :live="sp.result.value ? sp.reach.value : null" :label-of="(r) => runLabel(r, { kinds: texts.structures, roles: spreadTexts.roles, ui })" @reset="sp.history.value = []" />
              <aside class="mt-8 border-t-2 border-ink pt-4">
                <p class="caps text-note font-semibold">{{ ui.forYou }}</p>
                <p class="mt-2 text-takeaway font-medium tracking-tight">{{ spreadTexts.takeaway }}</p>
              </aside>
              <nav class="mt-8 flex flex-col border-b border-hair">
                <RowLink :href="siteHref(spreadTexts.report_link)">{{ ui.report }}</RowLink>
                <RowLink @click="go({ mode: 'structures', kind: route.kind })">{{ ui.structures }}</RowLink>
                <RowLink @click="go({ mode: 'film' })">{{ spreadTexts.film_link }}</RowLink>
              </nav>
              <p class="mt-6 text-note text-muted">{{ ui.source }}: {{ spreadTexts.source }}</p>
            </div>
            <ExploreCard
              v-else
              v-model:chart="chart"
              v-model:maths="maths"
              :ui="ui"
              :texts="texts"
              :metrics="METRICS"
              :model="model"
              :metric="metric"
              :facts="facts"
              :series="series"
              :rows="rows"
              @model="(m) => go({ ...route, model: m })"
              @metric="(m) => go({ ...route, metric: m })"
              @laws="toChapter(TOTAL)"
            />
          </article>
          <LegalLinks :ui="ui" class="mx-auto box-content max-w-prose px-6 pb-8 wide:max-w-none lg:px-10" />
        </div>
        <TourNav v-if="tour" :ui="ui" :chapter="route.chapter" :total="TOTAL" :nudge="complete" @back="toChapter(route.chapter - 1)" @next="next" />
      </aside>
    </main>
    <p class="sr-only" aria-live="polite">{{ announce }}</p>
  </div>
</template>
