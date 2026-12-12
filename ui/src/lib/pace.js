// Automatic pacing instead of a speed slider: slow enough at first to see each newcomer pick
// its links, then fast enough not to bore. Progress p = edges drawn / final edge count.
export const SLOW = 3 // steps per second while p < RAMP_FROM
export const FAST = 40 // steps per second from RAMP_TO on
const RAMP_FROM = 0.08
const RAMP_TO = 0.3

export const pace = (p) =>
  p < RAMP_FROM ? SLOW : p >= RAMP_TO ? FAST : SLOW + ((FAST - SLOW) * (p - RAMP_FROM)) / (RAMP_TO - RAMP_FROM)

/** Edges of BA(n, m): seed clique of m+1 dots, then m per newcomer. Pure chance draws as many. */
export const finalEdges = (n, m) => (m * (m + 1)) / 2 + (n - m - 1) * m
