// Tour helpers.

/** Law number -> the chapters (1-based) that show it; the closing laws chapter is not a back-link. */
export function lawChapters(story) {
  const out = {}
  story.forEach((c, i) => {
    if (!c.metric) return
    for (const n of c.laws ?? []) (out[n] ??= []).push(i + 1)
  })
  return out
}
