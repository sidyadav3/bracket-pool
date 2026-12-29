// Bracket rules. No React and no network in here, so it can be tested directly.
//
// A "slot" is one of the 64 starting positions, written `${region}-${seed}`.
// A "game" key is `${region}-${round}-${n}` for the regionals, then ff-0, ff-1, champ.
// Picks and results are both { [gameKey]: slot }.

export const POINTS = [1, 2, 4, 6, 8, 10];
export const ROUNDS = ["Round of 64", "Round of 32", "Sweet 16", "Elite 8", "Final Four", "Championship"];
export const ROUNDS_SHORT = ["R64", "R32", "S16", "E8", "F4", "Final"];
export const MAX_POINTS = 146;
export const SEED_ORDER = [1, 16, 8, 9, 5, 12, 4, 13, 6, 11, 3, 14, 7, 10, 2, 15];

/** All 63 games in playing order. regions[0] meets regions[1] in one semifinal, [2] meets [3] in the other. */
export function buildGames(regions) {
  const games = [];
  for (let round = 0; round < 4; round++) {
    for (const r of regions) {
      for (let n = 0; n < 8 >> round; n++) games.push({ key: `${r.key}-${round}-${n}`, round, region: r.key, n });
    }
  }
  games.push({ key: "ff-0", round: 4, n: 0 }, { key: "ff-1", round: 4, n: 1 }, { key: "champ", round: 5, n: 0 });
  return games;
}

/** The two feeder games, or null for a first-round game. */
export function feeders(key, regions) {
  if (key === "champ") return ["ff-0", "ff-1"];
  if (key === "ff-0") return [`${regions[0].key}-3-0`, `${regions[1].key}-3-0`];
  if (key === "ff-1") return [`${regions[2].key}-3-0`, `${regions[3].key}-3-0`];
  const [region, round, n] = key.split("-");
  if (round === "0") return null;
  return [`${region}-${round - 1}-${n * 2}`, `${region}-${round - 1}-${n * 2 + 1}`];
}

/** The two slots meeting in a game, given the winners so far. */
export function contestants(key, winners, regions) {
  const f = feeders(key, regions);
  if (f) return [winners[f[0]] || null, winners[f[1]] || null];
  const [region, , n] = key.split("-");
  return [`${region}-${SEED_ORDER[n * 2]}`, `${region}-${SEED_ORDER[n * 2 + 1]}`];
}

/** The games a slot must win, in order, to take the title. */
export function pathOf(slot, regions) {
  const [region, seed] = slot.split("-");
  const i = SEED_ORDER.indexOf(Number(seed));
  const ri = regions.findIndex((r) => r.key === region);
  return [
    ...[0, 1, 2, 3].map((round) => `${region}-${round}-${i >> (round + 1)}`),
    ri < 2 ? "ff-0" : "ff-1",
    "champ",
  ];
}

/** The only game in which two slots can meet. */
export function meetingGame(a, b, regions) {
  const other = new Set(pathOf(b, regions));
  return pathOf(a, regions).find((k) => other.has(k)) || null;
}

/** Set one winner and drop any later picks that relied on the team it replaced. */
export function applyPick(picks, key, slot, regions) {
  const old = picks[key];
  if (old === slot) return picks;
  const next = { ...picks, [key]: slot };
  if (old) {
    const path = pathOf(old, regions);
    for (const later of path.slice(path.indexOf(key) + 1)) if (next[later] === old) delete next[later];
  }
  return next;
}

/** 2026 brackets stored { seed, team } objects. Turn either format into slots. */
export function normalizePicks(raw, regions) {
  const out = {};
  if (!raw) return out;
  const byName = {};
  for (const r of regions) for (const t of r.teams) byName[t.name] = `${r.key}-${t.seed}`;
  for (const { key, region } of buildGames(regions)) {
    const v = raw[key];
    if (!v) continue;
    if (typeof v === "string") out[key] = v;
    else if (region) out[key] = `${region}-${v.seed}`;
    else if (byName[v.team]) out[key] = byName[v.team];
  }
  return out;
}

export function countPicks(picks) {
  return Object.values(picks).filter(Boolean).length;
}

export function eliminated(results, regions) {
  const out = new Set();
  for (const { key } of buildGames(regions)) {
    const won = results[key];
    if (!won) continue;
    for (const s of contestants(key, results, regions)) if (s && s !== won) out.add(s);
  }
  return out;
}

export function scoreEntry(picks, results, regions) {
  const out = eliminated(results, regions);
  const byRound = [0, 0, 0, 0, 0, 0];
  let total = 0, correct = 0, played = 0, open = 0;
  for (const { key, round } of buildGames(regions)) {
    const pick = picks[key];
    if (results[key]) {
      played++;
      if (pick === results[key]) {
        correct++;
        total += POINTS[round];
        byRound[round] += POINTS[round];
      }
    } else if (pick && !out.has(pick)) open += POINTS[round];
  }
  return { total, byRound, correct, played, max: total + open };
}

/** Standings order: points, then closest tiebreaker once the final is played, then most still possible. */
export function rankEntries(entries, results, regions, finalTotal = null) {
  const rows = entries.map((e) => ({
    ...e,
    ...scoreEntry(e.picks, results, regions),
    off: finalTotal != null && e.tiebreaker != null ? Math.abs(e.tiebreaker - finalTotal) : null,
  }));
  const tb = (r) => (finalTotal == null ? 0 : r.off ?? Infinity);
  const cmp = (a, b) => b.total - a.total || (tb(a) === tb(b) ? 0 : tb(a) - tb(b)) || b.max - a.max;
  rows.sort((a, b) => cmp(a, b) || a.name.localeCompare(b.name));
  rows.forEach((r, i) => { r.rank = i && cmp(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1; });
  return rows;
}

/** correct | wrong | out (picked team already lost earlier) | open */
export function pickState(key, picks, results, out) {
  if (!picks[key]) return null;
  if (results[key]) return picks[key] === results[key] ? "correct" : "wrong";
  return out.has(picks[key]) ? "out" : "open";
}
