// The film's clock and tree layout. Pure; scene durations come only from web/film/audio/durations.json.

/**
 * Narration lines (by index) during which the voice speaks about a study: the stage shows the scene's cards instead of the model.
 * tests/film.rs keeps the narration counts equal in both languages; film.test.js checks every index against them.
 */
export const REALITY_CAPTIONS = { luck: [4], complex: [5], shape: [3, 4], novelty: [0, 1] }

/** Scenes in order: [{ id, start, end }] in seconds. A pause follows every scene but the last. `durations`: { <scene id>: seconds }. */
export function timeline(scenes, durations, pause = 1.2) {
  let t = 0
  return scenes.map((s, i) => {
    const d = durations[s.id]
    if (!(typeof d === 'number' && d > 0)) throw new Error(`no duration for scene "${s.id}" in durations.json: run make voice`)
    const start = t
    t = start + d + (i < scenes.length - 1 ? pause : 0)
    return { id: s.id, start, end: start + d }
  })
}

/** The scene playing at second `t` and the seconds into it. A pause holds the scene's last frame; past the end, the last scene's full length. */
export function sceneAt(tl, t) {
  if (!tl.length) throw new Error('sceneAt: empty timeline')
  let index = tl.findLastIndex((s) => s.start <= t)
  if (index < 0) index = 0
  const { start, end } = tl[index]
  return { index, offset: Math.min(Math.max(t - start, 0), end - start) }
}

/**
 * Cascade tree as unit-square positions: depth on y (root 0, deepest dot 1), leaves evenly spread on x,
 * a parent over the mean of its children. `parent[dot]` is the parent dot, -1 for the root and for dots the cascade never reached.
 */
export function treeLayout(parent, root) {
  const children = new Map([[root, []]])
  parent.forEach((p, v) => {
    if (p < 0 || v === root) return
    if (!children.has(p)) children.set(p, [])
    children.get(p).push(v)
  })
  const depth = new Map([[root, 0]])
  const order = [root]
  for (const u of order) for (const c of children.get(u) ?? []) (depth.set(c, depth.get(u) + 1), order.push(c))
  // leaves in depth-first order, so branches do not cross
  const leaves = []
  const walk = (u) => (children.get(u)?.length ? children.get(u).forEach(walk) : leaves.push(u))
  walk(root)
  const maxDepth = Math.max(...depth.values())
  const x = new Map(leaves.map((u, i) => [u, leaves.length > 1 ? i / (leaves.length - 1) : 0.5]))
  // reversed BFS order: every child is placed before its parent
  for (const u of order.toReversed()) if (!x.has(u)) x.set(u, children.get(u).reduce((s, c) => s + x.get(c), 0) / children.get(u).length)
  return new Map(order.map((u) => [u, { x: x.get(u), y: maxDepth ? depth.get(u) / maxDepth : 0 }]))
}

/** Scene lengths of the rendered voice: web/film/audio/durations.json. Rejects with the URL and the cause (status or network). */
export async function loadDurations(get = fetch, url = '/film/audio/durations.json') {
  let r
  try {
    r = await get(url)
  } catch (err) {
    throw new Error(`${url}: ${err.message}`)
  }
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status} (run make voice)`)
  return r.json()
}

const KEYS = { ' ': 'toggle', ArrowLeft: 'back', ArrowRight: 'skip', m: 'mute', M: 'mute' }
/**
 * The player action for a keydown, or null to leave the key to the page. Keys act when focus is in the player (`inside`),
 * or anywhere but on a link or button while the stage is at least half in view (`visible`); scrolled to the transcript,
 * Space and arrows scroll the page.
 * Before the start only Space acts ('start').
 */
export function keyAction(e, { inside, visible, started }) {
  if (e.altKey || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return null
  if (!inside && !(visible && !/^(A|BUTTON|SUMMARY)$/.test(e.target.tagName))) return null
  if (!started) return e.key === ' ' ? 'start' : null
  return KEYS[e.key] ?? null
}
