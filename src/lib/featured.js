// Which live game to show first on the home page.
import { isHalftime } from "./format.js";

const seedOf = (t) => t.seed ?? (Number(t.slot?.split("-")[1]) || null);

/** Seconds left in regulation, or in the current overtime. */
function secondsLeft(g) {
  if (isHalftime(g)) return 1200;
  const [min, sec] = g.clock.includes(":") ? g.clock.split(":").map(Number) : [0, Number(g.clock)];
  return (min * 60 + sec || 0) + (g.period < 2 ? 1200 : 0);
}

/** Higher is more worth watching. A tight finish beats an upset brewing, then a close game, then a big matchup. */
export function excitement(g) {
  const [a, b] = g.teams;
  const [sa, sb] = [seedOf(a), seedOf(b)];
  const left = secondsLeft(g);
  const played = g.period > 2 ? 1 : 1 - Math.min(left, 2400) / 2400;
  const margin = Math.abs(a.score - b.score);
  const room = 6 + (14 * Math.min(left, 2400)) / 2400; // a lead this big means it's no longer close: 20 at tip-off, 6 at the end
  const close = Math.max(0, 1 - margin / room);
  let points = close * played * 40;
  if (g.period >= 2 && left <= 300 && close > 0) points += 100 + close * 40 + (300 - left) / 15 + (g.period > 2 ? 20 : 0);
  if (sa && sb) {
    if (sa <= 4 && sb <= 4 && close > 0) points += 24 - 2 * (sa + sb);
    const gap = Math.abs(sa - sb);
    const lead = sa > sb ? a.score - b.score : b.score - a.score; // the underdog's
    if (gap >= 4 && played >= 0.25 && lead >= -4) points += ((lead > 0 ? 30 : 18) + gap * 2) * (0.5 + played / 2);
  }
  return points;
}

/**
 * The order to show live games in, and the one on screen. Ranked once, then left alone so nothing moves
 * while someone is reading: new games join the end. Ranked afresh when the game on screen finishes.
 */
export function lineup(prev, live) {
  const ranked = [...live].sort((x, y) => excitement(y) - excitement(x) || x.start.localeCompare(y.start)).map((g) => g.id);
  if (!ranked.includes(prev.shown)) return { ids: ranked, shown: ranked[0] ?? null };
  const kept = prev.ids.filter((id) => ranked.includes(id));
  return { ids: [...kept, ...ranked.filter((id) => !kept.includes(id))], shown: prev.shown };
}
