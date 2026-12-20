// One spreading run on a finished structure (Rust core). Animates the rounds, at most 0.6 s each, a run in at most 15 s.
// The graph is complete from the start (no reveal), in the shape NetworkView reads.
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { spread, spread_role_dot, structure } from '../wasm/webcore.js'
import { nextRun } from '../lib/runs.js'
import { addRun, cumulative, dotStates, reachShare, roundSeconds } from '../lib/spread.js'

/** A finished structure (network `netSeed`) in the shape NetworkView reads; `run` tells NetworkView to lay it out anew. */
export function buildGraph(kind, run, netSeed = 1) {
  const { n, edges } = JSON.parse(structure(kind, netSeed))
  const degrees = new Array(n).fill(0)
  for (const id of edges) degrees[id]++
  const ids = Array.from({ length: n }, (_, i) => i)
  return { run, model: kind === 'scale-free' ? 'ba' : 'er', n, edges, degrees, fitness: ids.map(() => 1), birth: ids }
}

export function useSpread() {
  const kind = ref('random')
  // defaults where the start place matters (sweep θ 2, d 3, p 0.5, scale-free: hub 96 %, edge 44 %); role is only the preset of the role buttons
  const p = ref(0.5)
  const theta = ref(2)
  const d = ref(3)
  const role = ref('hub')
  const dot = ref(null)
  const byRole = ref(false) // the seed came from a role button, not from a tapped dot
  const graph = shallowRef(null)
  const result = shallowRef(null)
  const round = ref(0)
  const states = shallowRef(new Uint8Array(0))
  const history = ref([])
  const current = shallowRef(null) // the run on screen: {kind, p, theta, d, seed: {role}|{dot}, curve}
  // reach as the report counts it: beyond the seeds; the current round's share, final value = result.reach
  const reach = computed(() => (result.value && graph.value ? reachShare(result.value.per_round.slice(0, round.value + 1), graph.value.n) : 0))
  let frame
  let started = false

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const stop = () => cancelAnimationFrame(frame)
  const last = () => result.value.per_round.length - 1

  function show(r) {
    round.value = r
    states.value = dotStates(result.value.adopted_at, result.value.seeds, r)
  }

  /** Files the run under the parameters it started with, however the controls moved since. */
  function finish(snap) {
    history.value = addRun(history.value, snap)
  }

  function run() {
    stop()
    const seed = 1 + Math.floor(Math.random() * 1e9)
    if (dot.value === null) dot.value = spread_role_dot(kind.value, 1, role.value, seed)
    result.value = JSON.parse(spread(kind.value, 1, dot.value, p.value, theta.value, d.value, seed, 'neighbourhood'))
    const seedOf = byRole.value ? { role: role.value } : { dot: dot.value }
    const snap = { kind: kind.value, p: p.value, theta: theta.value, d: d.value, seed: seedOf, curve: cumulative(result.value.per_round) }
    current.value = snap
    if (reduced() || last() <= 0) {
      show(last())
      finish(snap)
      return
    }
    show(0)
    const seconds = roundSeconds(last())
    let t0
    const tick = (now) => {
      t0 ??= now
      const r = Math.min(Math.floor((now - t0) / 1000 / seconds), last())
      if (r !== round.value) show(r)
      if (r < last()) frame = requestAnimationFrame(tick)
      else finish(snap)
    }
    frame = requestAnimationFrame(tick)
  }

  /** `seedDot` null: the role picks the dot. */
  function launch(seedDot) {
    dot.value = seedDot
    byRole.value = seedDot === null
    started = true
    run()
  }

  /** Shows the structure, every dot untouched; a tap or a role button starts the run. */
  function start(k) {
    reset()
    kind.value = k
    graph.value = buildGraph(k, nextRun())
    states.value = new Uint8Array(graph.value.n)
  }
  function seedAt(id) {
    launch(id)
  }
  function seedRole(r) {
    role.value = r
    launch(null)
  }
  function reset() {
    stop()
    result.value = null
    states.value = new Uint8Array(0)
    round.value = 0
    dot.value = null
    byRole.value = false
    started = false
  }

  // p, θ and d restart; a tapped dot stays, a role seed is picked again
  watch([p, theta, d], () => {
    if (!started) return
    launch(byRole.value ? null : dot.value)
  })

  onBeforeUnmount(stop)

  return { kind, p, theta, d, role, dot, byRole, current, graph, result, round, states, history, reach, start, seedAt, seedRole, reset }
}
