// One finished structure (Rust core), drawn link by link (lib/reveal.js). Exposes the drawn part
// in the shape NetworkView reads, plus the whole network's numbers and charts.
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { structure } from '../wasm/webcore.js'
import { revealed } from '../lib/reveal.js'
import { nextRun } from '../lib/runs.js'

export function useStructure() {
  const graph = shallowRef(null)
  const data = shallowRef(null) // {n, edges, facts, charts}
  const running = ref(true)
  const complete = ref(false)
  let kind = null
  let run = 0
  let t = 0
  let shown = -1

  function read(count) {
    const edges = data.value.edges.slice(0, 2 * count)
    // dots appear with their first link; in the random network all are there from the start
    let n = kind === 'random' ? data.value.n : 0
    for (const id of edges) n = Math.max(n, id + 1)
    const degrees = new Array(n).fill(0)
    for (const id of edges) degrees[id]++
    const ids = Array.from({ length: n }, (_, i) => i)
    // NetworkView labels a hub by arrival only where dots arrive in order (scale-free)
    graph.value = { run, model: kind === 'scale-free' ? 'ba' : 'er', n, edges, degrees, fitness: ids.map(() => 1), birth: ids }
    shown = count
  }

  /** Draw `k` anew; a new seed gives new luck (the hierarchical model has none). */
  function start(k, seed = 1) {
    kind = k
    data.value = JSON.parse(structure(k, seed))
    run = nextRun()
    t = 0
    complete.value = false
    running.value = true
    read(0)
  }
  const again = () => start(kind, 1 + Math.floor(Math.random() * 1e6))

  let frame, last
  function loop(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0
    last = now
    if (data.value && running.value && !complete.value) {
      t += dt
      const total = data.value.edges.length / 2
      const c = revealed(t, total)
      if (c !== shown) read(c)
      complete.value = c === total
    }
    frame = requestAnimationFrame(loop)
  }
  onMounted(() => (frame = requestAnimationFrame(loop)))
  onBeforeUnmount(() => cancelAnimationFrame(frame))

  return { graph, data, running, complete, start, again }
}
