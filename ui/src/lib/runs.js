// One counter for every network drawn: NetworkView starts afresh only when the run id changes,
// and the tour's growing network and the structures share that one view.
let last = 0
export const nextRun = () => ++last
