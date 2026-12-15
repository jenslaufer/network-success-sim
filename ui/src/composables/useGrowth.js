// Grows one network (Rust core, krABMaga schedule) with automatic pacing. Exposes the graph for
// drawing, every frame, and a `tick` that bumps at most twice a second for the live numbers.
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { Sim } from '../wasm/webcore.js'
import { M, N } from '../content.js'
import { finalEdges, pace } from '../lib/pace.js'
import { nextRun } from '../lib/runs.js'

const FINAL = finalEdges(N, M)
const PANEL_MS = 500

export function useGrowth({ onComplete } = {}) {
  const graph = shallowRef(null)
  const running = ref(true)
  const complete = ref(false)
  const tick = ref(0)
  let sim = null
  let run = 0
  let model = null

  function read() {
    graph.value = {
      run,
      model,
      n: sim.n_nodes(),
      edges: sim.edges(),
      degrees: sim.degrees(),
      fitness: sim.fitness(),
      birth: sim.birth(),
    }
  }

  /** A fresh network under `model`, always with new luck. */
  function start(rule) {
    sim?.free()
    model = rule
    sim = new Sim(model, N, M, 1 + Math.floor(Math.random() * 1e6))
    run = nextRun()
    acc = 0
    complete.value = false
    running.value = true
    read()
    tick.value++
  }

  const facts = (metric, lang) => (sim ? JSON.parse(sim.facts(metric, lang)) : {})
  const series = (metric) => (sim ? JSON.parse(sim.series(metric)) : null)

  let frame, last, acc = 0, lastPanel = 0
  function loop(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0 // no burst after a hidden tab
    last = now
    if (sim && running.value && !complete.value) {
      acc += dt * pace(graph.value.edges.length / 2 / FINAL)
      const k = Math.floor(acc)
      if (k > 0) {
        acc -= k
        complete.value = sim.step(k)
        read()
        if (complete.value || now - lastPanel > PANEL_MS) {
          lastPanel = now
          tick.value++
        }
        if (complete.value) onComplete?.(model)
      }
    }
    frame = requestAnimationFrame(loop)
  }
  onMounted(() => (frame = requestAnimationFrame(loop)))
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    sim?.free()
  })

  return { graph, running, complete, tick, start, facts, series }
}
