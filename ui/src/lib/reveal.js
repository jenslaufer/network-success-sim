// The structures page draws a finished network link by link: slowly at first, so the start of
// the pattern (a ring, a first module) is visible, then faster. Quadratic ease-in over REVEAL_S.
export const REVEAL_S = 10

/** Links shown `t` seconds after the start, out of `total`. */
export const revealed = (t, total) => Math.min(total, Math.ceil(total * Math.min(1, Math.max(0, t / REVEAL_S)) ** 2))
