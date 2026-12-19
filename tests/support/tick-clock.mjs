// Preloaded with `node --import`: every `Date.now()` call advances the clock by `ISSWF_TICK_MS` milliseconds,
// so two runs with different values measure different elapsed times for the same work.
let now = Date.now();
const tick = Number(process.env.ISSWF_TICK_MS ?? 0);
Date.now = () => (now += tick);
