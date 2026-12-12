<script setup>
// Tour or Explore over one growing network. The URL path names language and state
// (/en/tour/3/, /de/explore/#ba/distance); completed runs are kept per rule for the compare strip.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, watchEffect } from 'vue'
import { LANGS, MODEL_IDS, UI, fill, loadMetrics, loadTexts } from './content.js'
import { parseUrl, toPath } from './lib/route.js'
import { pageTitle } from './lib/site.js'
import { compareEntry, compareRows } from './lib/compare.js'
import { lawChapters } from './lib/story.js'
import { useGrowth } from './composables/useGrowth.js'
import { usePersisted } from './composables/usePersisted.js'
import AppHeader from './components/AppHeader.vue'
import NetworkView from './components/NetworkView.vue'
import NetworkBar from './components/NetworkBar.vue'
import TourCard from './components/TourCard.vue'
import ExploreCard from './components/ExploreCard.vue'
import TourNav from './components/TourNav.vue'
import LegalLinks from './components/LegalLinks.vue'

const TEXTS = loadTexts()
const METRICS = loadMetrics()
const TOTAL = TEXTS.en.story.length
const SEEN = lawChapters(TEXTS.en.story)
const OPTS = { chapters: TOTAL, laws: TEXTS.en.laws.length, models: MODEL_IDS, metrics: METRICS, langs: LANGS }

const lang = usePersisted('lang', navigator.language.startsWith('de') ? 'de' : 'en', (l) => LANGS.includes(l))
const mode = usePersisted('mode', 'tour', (m) => m === 'tour' || m === 'explore')
const chart = usePersisted('chart', false, (b) => typeof b === 'boolean')
const maths = usePersisted('maths', false, (b) => typeof b === 'boolean')
const ui = computed(() => UI[lang.value])
const texts = computed(() => TEXTS[lang.value])

// --- route ---
const fallback = () => (mode.value === 'explore' ? { mode: 'explore', model: 'ba', metric: 'degree' } : { mode: 'tour', chapter: 1 })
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
const last = { tour: { mode: 'tour', chapter: 1 }, explore: null }
watch(route, (r) => {
  mode.value = r.mode
  last[r.mode] = r
}, { immediate: true })

const tour = computed(() => route.value.mode === 'tour')
const chapter = computed(() => (tour.value ? texts.value.story[route.value.chapter - 1] : null))
const model = computed(() => (tour.value ? chapter.value.model : route.value.model))
const metric = computed(() => (tour.value ? chapter.value.metric : route.value.metric)) // null: laws chapter
const t = computed(() => metric.value && texts.value.metrics[metric.value])
const mark = computed(() => (tour.value ? chapter.value.mark : (t.value.everyday.mark ?? 'none')))

function switchMode(m) {
  if (m === route.value.mode) return
  go(m === 'tour' ? last.tour : (last.explore ?? { mode: 'explore', model: model.value, metric: metric.value ?? 'degree' }))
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
watch(model, (m) => growth.start(m), { immediate: true })

// the core is not reactive; `tick` says when its numbers moved
const facts = computed(() => (growth.tick.value, growth.facts(metric.value ?? 'degree', lang.value)))
const series = computed(() => (growth.tick.value, chart.value && metric.value ? growth.series(metric.value) : null))
const rows = computed(() => {
  if (!t.value) return []
  const e = t.value.everyday
  const stored = Object.fromEntries(Object.entries(results.value).map(([m, r]) => [m, compareEntry(e, r[lang.value][metric.value])]))
  return compareRows(stored, model.value, compareEntry(e, facts.value), MODEL_IDS)
})
const headline = computed(() => (t.value ? fill(t.value.everyday.headline, facts.value) : chapter.value.title))
const netLabel = computed(() => `${ui.value.network.replace('{n}', graph.value?.n ?? 0)} ${headline.value}`)
const announce = ref('')
watch(complete, (c) => (announce.value = c ? headline.value : ''))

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
  <div class="flex h-dvh flex-col overflow-x-clip">
    <button class="ix sr-only z-50 bg-ink px-4 py-2 text-paper focus:not-sr-only focus:absolute focus:left-2 focus:top-2" @click="card.focus()">
      {{ ui.skip }}
    </button>
    <AppHeader :ui="ui" :mode="route.mode" @mode="switchMode" @lang="switchLang" />

    <main ref="scroller" class="scroll-quiet relative min-h-0 flex-1 overflow-y-auto overflow-x-clip wide:flex wide:overflow-hidden">
      <section class="sticky top-0 z-10 flex h-[42svh] flex-col border-b border-hair bg-paper md:h-[45svh] wide:static wide:h-auto wide:min-w-0 wide:flex-1 wide:border-b-0">
        <div class="min-h-0 flex-1">
          <NetworkView :graph="graph" :mark="mark" :complete="complete" :ui="ui" :label="netLabel" />
        </div>
        <NetworkBar
          :ui="ui"
          :model="model"
          :mark="mark"
          :running="running"
          :complete="complete"
          :graph="graph"
          @toggle="running = !running"
          @again="growth.start(model)"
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
