// When the network canvas needs a new frame. Redrawing a still network every frame costs a dense
// one (1,875 long links) more than a frame's budget; so it is drawn only when something changed.

/** True while the layout moves, something changed, a new link still fades or the view eases. */
export const needsDraw = ({ moving, dirty, fadingUntil, now, easing }) => moving || dirty || now < fadingUntil || easing

/** The eased view is within half a pixel and a thousandth of scale of its target. */
export const settled = (view, target) =>
  Math.abs(view.x - target.x) < 0.5 &&
  Math.abs(view.y - target.y) < 0.5 &&
  Math.abs(view.sx / target.sx - 1) < 1e-3 &&
  Math.abs(view.sy / target.sy - 1) < 1e-3
