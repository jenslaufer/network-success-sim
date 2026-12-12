<script setup>
// Grows one network (Rust core, krABMaga schedule) and keeps network view and panel in step.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, watchEffect } from 'vue'
import { Sim } from './wasm/webcore.js'
import { LANGS, M, MODEL_IDS, N, UI, loadMetrics, loadTexts } from './content.js'
import NetworkView from './components/NetworkView.vue'
import ExplainPanel from './components/ExplainPanel.vue'
import LawsPanel from './components/LawsPanel.vue'

const TEXTS = loadTexts()
const metrics = loadMetrics()

const saved = localStorage.getItem('lang')
const lang = ref(LANGS.includes(saved) ? saved : navigator.language.startsWith('de') ? 'de' : 'en')
const ui = computed(() => UI[lang.value])
const model = ref('ba')
const seed = ref(1)
const speed = ref(20) // steps per second
const running = ref(true)
const complete = ref(false)
const view = ref('metrics') // or 'laws'
const level = ref('everyday')
const metric = ref('degree')
const graph = shallowRef(null)
const facts = shallowRef({})
const series = shallowRef(null)

let sim = null

function readGraph() {
  graph.value = {
    model: model.value,
    n: sim.n_nodes(),
    edges: sim.edges(),
    degrees: sim.degrees(),
    fitness: sim.fitness(),
    birth: sim.birth(),
  }
}

// the laws use the degree numbers
function readPanel() {
  const id = view.value === 'laws' ? 'degree' : metric.value
  facts.value = JSON.parse(sim.facts(id, lang.value))
  series.value = JSON.parse(sim.series(id))
}

function restart() {
  sim?.free()
  sim = new Sim(model.value, N, M, seed.value)
  complete.value = false
  running.value = true
  readGraph()
  readPanel()
}

function newSeed() {
  seed.value = 1 + Math.floor(Math.random() * 1e6)
  restart()
}

// growth loop: `speed` steps per second, panel numbers at most twice a second
let frame, last, acc = 0, lastPanel = 0
function tick(now) {
  const dt = last ? (now - last) / 1000 : 0
  last = now
  if (running.value && !complete.value) {
    acc += dt * speed.value
    const k = Math.floor(acc)
    if (k > 0) {
      acc -= k
      complete.value = sim.step(k)
      readGraph()
      if (complete.value || now - lastPanel > 500) {
        readPanel()
        lastPanel = now
      }
    }
  }
  frame = requestAnimationFrame(tick)
}

watch(model, restart)
watch([metric, view, lang], readPanel)
watchEffect(() => {
  localStorage.setItem('lang', lang.value)
  document.documentElement.lang = lang.value
  document.title = ui.value.title
})
onMounted(() => {
  restart()
  frame = requestAnimationFrame(tick)
})
onBeforeUnmount(() => cancelAnimationFrame(frame))

const tab = (on) => (on ? 'bg-node-dark font-semibold text-white shadow-sm' : 'text-stone-600 hover:text-stone-900')
</script>

<template>
  <div class="flex min-h-dvh flex-col lg:h-dvh">
    <header class="border-b border-stone-200 bg-white px-4 py-3 lg:px-6">
      <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
        <h1 class="text-lg font-semibold tracking-tight">{{ ui.title }}</h1>
        <div class="flex rounded-lg bg-stone-100 p-1 text-sm">
          <button v-for="m in MODEL_IDS" :key="m" class="rounded-md px-3 py-1.5 transition" :class="tab(model === m)" @click="model = m">
            {{ ui.models[m].label }}
          </button>
        </div>
        <div class="flex items-center gap-2 text-sm">
          <button
            class="w-24 rounded-lg bg-stone-900 px-3 py-1.5 font-medium text-white hover:bg-stone-700 disabled:opacity-40"
            :disabled="complete"
            @click="running = !running"
          >
            {{ complete ? ui.done : running ? ui.pause : ui.resume }}
          </button>
          <button class="whitespace-nowrap rounded-lg px-3 py-1.5 ring-1 ring-stone-300 hover:bg-stone-100" @click="newSeed">{{ ui.fresh }}</button>
          <label class="ml-2 flex items-center gap-2 text-stone-600">
            {{ ui.speed }}
            <input v-model.number="speed" type="range" min="2" max="200" class="w-24 accent-stone-900" />
          </label>
        </div>
        <div class="flex rounded-lg bg-stone-100 p-1 text-xs lg:ml-auto">
          <button v-for="l in LANGS" :key="l" class="rounded-md px-2 py-1 uppercase transition" :class="tab(lang === l)" @click="lang = l">
            {{ l }}
          </button>
        </div>
      </div>
      <p class="mt-2 text-sm text-stone-600">{{ ui.models[model].rule }}</p>
    </header>

    <main class="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
      <section class="relative h-[60vh] shrink-0 lg:h-auto lg:flex-1">
        <NetworkView :graph="graph" :ui="ui" />
        <div class="pointer-events-none absolute bottom-3 left-4 right-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md lg:right-auto bg-white/85 px-3 py-1.5 text-xs text-stone-600">
          <span>{{ graph?.n ?? 0 }} {{ ui.nodes }} · {{ (graph?.edges.length ?? 0) / 2 }} {{ ui.edges }}</span>
          <span class="flex items-center gap-1.5">
            <span class="inline-block h-2 w-10 rounded-full bg-gradient-to-r from-node-light to-node-dark" />
            {{ model === 'fitness' ? ui.shadeFitness : ui.shadeDegree }}
          </span>
          <span>{{ ui.size }}</span>
        </div>
      </section>
      <aside class="flex flex-col gap-4 border-t border-stone-200 bg-stone-50 p-4 lg:w-[460px] lg:overflow-y-auto lg:border-t-0 lg:border-l lg:p-6">
        <div class="flex rounded-lg bg-stone-100 p-1 text-sm ring-1 ring-stone-200">
          <button v-for="v in ['metrics', 'laws']" :key="v" class="flex-1 rounded-md px-3 py-1.5 transition" :class="tab(view === v)" @click="view = v">
            {{ ui.views[v] }}
          </button>
        </div>
        <ExplainPanel
          v-if="view === 'metrics'"
          v-model:level="level"
          v-model:metric="metric"
          :texts="TEXTS[lang].metrics"
          :metrics="metrics"
          :model="model"
          :facts="facts"
          :series="series"
          :ui="ui"
        />
        <LawsPanel v-else :laws="TEXTS[lang].laws" :model="model" :facts="facts" :ui="ui" />
      </aside>
    </main>
  </div>
</template>
