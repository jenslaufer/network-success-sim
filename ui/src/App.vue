<script setup>
// Grows one network (Rust core, krABMaga schedule) and keeps network view and panel in step.
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { Sim } from './wasm/webcore.js'
import { M, MODELS, N, loadMetrics, loadTexts } from './content.js'
import NetworkView from './components/NetworkView.vue'
import ExplainPanel from './components/ExplainPanel.vue'

const texts = loadTexts()
const metrics = loadMetrics()

const model = ref('ba')
const seed = ref(1)
const speed = ref(20) // steps per second
const running = ref(true)
const complete = ref(false)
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

function readPanel() {
  facts.value = JSON.parse(sim.facts(metric.value))
  series.value = JSON.parse(sim.series(metric.value))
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
watch(metric, readPanel)
onMounted(() => {
  restart()
  frame = requestAnimationFrame(tick)
})
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <div class="flex min-h-dvh flex-col lg:h-dvh">
    <header class="border-b border-stone-200 bg-white px-4 py-3 lg:px-6">
      <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
        <h1 class="text-lg font-semibold tracking-tight">Wie Netzwerke wachsen</h1>
        <div class="flex rounded-lg bg-stone-100 p-1 text-sm">
          <button
            v-for="m in MODELS"
            :key="m.id"
            class="rounded-md px-3 py-1.5 transition"
            :class="model === m.id ? 'bg-node-dark font-semibold text-white shadow-sm' : 'text-stone-600 hover:text-stone-900'"
            @click="model = m.id"
          >
            {{ m.label }}
          </button>
        </div>
        <div class="flex items-center gap-2 text-sm">
          <button
            class="w-24 rounded-lg bg-stone-900 px-3 py-1.5 font-medium text-white hover:bg-stone-700 disabled:opacity-40"
            :disabled="complete"
            @click="running = !running"
          >
            {{ complete ? 'Fertig' : running ? 'Pause' : 'Weiter' }}
          </button>
          <button class="whitespace-nowrap rounded-lg px-3 py-1.5 ring-1 ring-stone-300 hover:bg-stone-100" @click="newSeed">Neues Netz</button>
          <label class="ml-2 flex items-center gap-2 text-stone-600">
            Tempo
            <input v-model.number="speed" type="range" min="2" max="200" class="w-24 accent-stone-900" />
          </label>
        </div>
      </div>
      <p class="mt-2 text-sm text-stone-600">{{ MODELS.find((m) => m.id === model).rule }}</p>
    </header>

    <main class="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
      <section class="relative h-[60vh] shrink-0 lg:h-auto lg:flex-1">
        <NetworkView :graph="graph" />
        <div class="pointer-events-none absolute bottom-3 left-4 right-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md lg:right-auto bg-white/85 px-3 py-1.5 text-xs text-stone-600">
          <span>{{ graph?.n ?? 0 }} Knoten · {{ (graph?.edges.length ?? 0) / 2 }} Kanten</span>
          <span class="flex items-center gap-1.5">
            <span class="inline-block h-2 w-10 rounded-full bg-gradient-to-r from-node-light to-node-dark" />
            {{ model === 'fitness' ? 'Fitness: wenig → viel' : 'Kontakte: wenige → viele' }}
          </span>
          <span>Größe = Kontakte</span>
        </div>
      </section>
      <aside class="border-t border-stone-200 bg-stone-50 p-4 lg:w-[440px] lg:overflow-y-auto lg:border-t-0 lg:border-l lg:p-6">
        <ExplainPanel
          v-model:level="level"
          v-model:metric="metric"
          :texts="texts"
          :metrics="metrics"
          :model="model"
          :facts="facts"
          :series="series"
        />
      </aside>
    </main>
  </div>
</template>
