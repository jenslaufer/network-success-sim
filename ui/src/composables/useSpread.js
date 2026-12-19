// One spreading run on a finished structure (Rust core). Animates the round, 0.6 s each.
// The graph is complete from the start (no reveal), in the shape NetworkView reads.
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { spread, spread_role_dot, structure } from '../wasm/webcore.js'
import { nextRun } from '../lib/runs.js'
import { addRun, cumulative, dotStates } from '../lib/spread.js'

const ROUND_SECONDS = 0.6

function buildGraph(kind, run) {
  const { n, edges } = JSON.parse(structure(kind, 1))
  const degrees = new Array(n).fill(0)
  for (const id of edges) degrees[id]++
  const ids = Array.from({ length: n }, (_, i) => i)
  return { run, model: kind === 'scale-free' ? 'ba' : 'er', n, edges, degrees, fitness: ids.map(() => 1), birth: ids }
}

export function useSpread() {
  const kind = ref('random')
  const p = ref(0.3)
  const theta = ref(1)
  const d = ref(3)
  const role = ref('hub')
  const dot = ref(null)
  const graph = shallowRef(null)
  const result = shallowRef(null)
  const round = ref(0)
  const states = shallowRef(new Uint8Array(0))
  const history = ref([])
  let seedLabel = '' // how the seed was picked: "role hub" or "dot 12"
  let label = ''
  let frame
  let started = false

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const stop = () => cancelAnimationFrame(frame)
  const last = () => result.value.per_round.length - 1

  function show(r) {
    round.value = r
    states.value = dotStates(result.value.adopted_at, result.value.seeds, r)
  }

  function finish() {
    const r = result.value
    history.value = addRun(history.value, { kind: kind.value, p: p.value, theta: theta.value, d: d.value, label, curve: cumulative(r.per_round) })
  }

  function run() {
    stop()
    const seed = 1 + Math.floor(Math.random() * 1e9)
    if (dot.value === null) dot.value = spread_role_dot(kind.value, 1, role.value, seed)
    result.value = JSON.parse(spread(kind.value, 1, dot.value, p.value, theta.value, d.value, seed))
    label = `${kind.value} · p ${Math.round(p.value * 100)} % · θ ${theta.value} · d ${d.value} · ${seedLabel}`
    if (reduced() || last() <= 0) {
      show(last())
      finish()
      return
    }
    show(0)
    let t0
    const tick = (now) => {
      t0 ??= now
      const r = Math.min(Math.floor((now - t0) / 1000 / ROUND_SECONDS), last())
      if (r !== round.value) show(r)
      if (r < last()) frame = requestAnimationFrame(tick)
      else finish()
    }
    frame = requestAnimationFrame(tick)
  }

  /** Every start names how its seed was picked; the label keeps that name. */
  function launch(how, seedDot) {
    seedLabel = how
    dot.value = seedDot
    started = true
    run()
  }

  function start(k) {
    kind.value = k
    graph.value = buildGraph(k, nextRun())
    launch(`role ${role.value}`, null)
  }
  function seedAt(id) {
    launch(`dot ${id}`, id)
  }
  function seedRole(r) {
    role.value = r
    launch(`role ${r}`, null)
  }
  function reset() {
    stop()
    result.value = null
    states.value = new Uint8Array(0)
    round.value = 0
    dot.value = null
    started = false
  }

  // p, θ and d restart; a tapped dot stays, a role seed is picked again
  watch([p, theta, d], () => {
    if (!started) return
    launch(seedLabel, seedLabel.startsWith('dot') ? dot.value : null)
  })

  onBeforeUnmount(stop)

  return { kind, p, theta, d, dot, graph, result, round, states, history, start, seedAt, seedRole, reset }
}
