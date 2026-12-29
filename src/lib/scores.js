// Live scores from ESPN's public scoreboard feed. It is unofficial and has no key,
// so everything here tolerates missing fields, and admins can override any result.
import { SEED_ORDER, contestants, meetingGame, pathOf } from "./bracket.js";

const URL_BASE = "https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/scoreboard";

const ymd = (d) => d.toISOString().slice(0, 10).replaceAll("-", "");

/** The title game is the first Monday in April; Selection Sunday is 22 days earlier. */
export function selectionSunday(year) {
  const april = new Date(Date.UTC(year, 3, 1));
  const firstMonday = 1 + ((8 - april.getUTCDay()) % 7);
  return new Date(Date.UTC(year, 3, firstMonday - 22));
}

/** Opening Round through the final, as offsets in days from Selection Sunday. */
export function tournamentDates(year) {
  const start = selectionSunday(year);
  return [2, 3, 4, 5, 6, 7, 11, 12, 13, 14, 20, 22].map((n) => {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + n);
    return ymd(d);
  });
}

/** When each round is played: [name, first day, last day]. */
export function roundDates(year) {
  const d = tournamentDates(year);
  return [["Opening Round", d[0], d[1]], ["Round of 64", d[2], d[3]], ["Round of 32", d[4], d[5]], ["Sweet 16", d[6], d[7]],
    ["Elite 8", d[8], d[9]], ["Final Four", d[10], d[10]], ["Championship", d[11], d[11]]];
}

const ROUND_WORDS = [/1st Round/i, /2nd Round/i, /Sweet 16/i, /Elite 8/i, /Final Four/i, /National Championship/i];
const validSeed = (n) => (n >= 1 && n <= 16 ? n : null); // ESPN uses 99 for "not known yet"

export function parseEvent(e, date) {
  const c = e.competitions?.[0];
  if (!c) return null;
  const headline = c.notes?.map((n) => n.headline).find((h) => /Basketball Championship/i.test(h || "")) || "";
  if (!headline) return null;
  const type = e.status?.type || {};
  return {
    id: e.id,
    date,
    start: e.date,
    timeSet: c.timeValid !== false,
    // Postponed and cancelled games are not finals, whatever their state says.
    state: type.state === "post" && !type.completed ? "off" : type.state || "pre",
    detail: type.shortDetail || "",
    clock: e.status?.displayClock || "",
    period: e.status?.period || 0,
    headline,
    opening: /First Four|Opening Round/i.test(headline), // plays for a place in the 64
    round: ROUND_WORDS.findIndex((w) => w.test(headline)),
    region: headline.match(/- (\w+) Region/i)?.[1]?.toLowerCase() || null,
    tv: c.broadcasts?.flatMap((b) => b.names || [])[0] || "",
    venue: [c.venue?.fullName, c.venue?.address?.city].filter(Boolean).join(", "),
    teams: (c.competitors || []).map((t) => ({
      id: String(t.team?.id ?? ""),
      name: t.team?.shortDisplayName || t.team?.displayName || "TBD",
      abbr: t.team?.abbreviation || "",
      color: t.team?.color ? `#${t.team.color}` : null,
      alt: t.team?.alternateColor ? `#${t.team.alternateColor}` : null,
      seed: validSeed(t.curatedRank?.current),
      score: Number(t.score) || 0,
      won: t.winner === true,
    })),
  };
}

export async function fetchDay(date, signal) {
  const res = await fetch(`${URL_BASE}?groups=100&limit=100&dates=${date}`, { signal });
  if (!res.ok) throw new Error(`ESPN returned ${res.status}`);
  const json = await res.json();
  return (json.events || []).map((e) => parseEvent(e, date)).filter(Boolean);
}

/** Attach each game to its place in our bracket, worked out from who is playing. */
export function placeGames(games, regions) {
  const slotOf = {};
  for (const r of regions) for (const t of r.teams) for (const id of t.ids) slotOf[id] = `${r.key}-${t.seed}`;
  // A team we couldn't identify in advance takes the slot opposite its known first-round opponent.
  for (const g of games) {
    if (g.round !== 0 || g.teams.length !== 2) continue;
    const known = g.teams.find((t) => slotOf[t.id]);
    const other = g.teams.find((t) => !slotOf[t.id] && Number(t.id) > 0);
    if (!known || !other) continue;
    const slot = slotOf[known.id];
    slotOf[other.id] = contestants(pathOf(slot, regions)[0], {}, regions).find((s) => s !== slot);
  }
  return games.map((g) => {
    if (g.teams.length !== 2) return { ...g, key: null };
    const teams = g.teams.map((t) => ({ ...t, slot: slotOf[t.id] || null }));
    const [a, b] = teams.map((t) => t.slot);
    const key = !g.opening && a && b && a !== b ? meetingGame(a, b, regions) : null;
    return { ...g, teams, key };
  });
}

export function resultsFrom(placed) {
  const results = {};
  let finalTotal = null;
  for (const g of placed) {
    if (!g.key || g.state !== "post") continue;
    const w = g.teams.find((t) => t.won);
    if (!w) continue;
    results[g.key] = w.slot;
    if (g.key === "champ") finalTotal = g.teams[0].score + g.teams[1].score;
  }
  return { results, finalTotal };
}

/** Admin overrides win. Anything that no longer fits the bracket above it is dropped. */
export function mergeResults(live, overrides, regions, games) {
  const merged = { ...live, ...overrides };
  const out = {};
  for (const { key } of games) {
    if (merged[key] && contestants(key, out, regions).includes(merged[key])) out[key] = merged[key];
  }
  return out;
}

/**
 * Build the 64-team field from ESPN's first-round games. Slots still waiting on an Opening
 * Round game hold both teams, e.g. "HOW/UMBC", and either one's id will match later.
 * order = four region keys; the first two meet in the Final Four, as do the last two.
 */
export function buildField(games, order) {
  const slots = {};
  const isReal = (t) => Number(t.id) > 0 && !/TBD/i.test(t.name) && t.seed;
  const add = (g, t) => {
    if (!isReal(t)) return;
    const list = (slots[`${g.region}-${t.seed}`] ||= []);
    if (!list.some((x) => x.id === t.id)) list.push(t);
  };
  for (const g of games) if (g.region && g.opening) {
    const w = g.state === "post" && g.teams.find((t) => t.won);
    (w ? [w] : g.teams).forEach((t) => add(g, t));
  }
  for (const g of games) if (g.region && g.round === 0) g.teams.forEach((t) => add(g, t));

  const missing = [];
  const regions = order.map((key) => ({
    key,
    name: key[0].toUpperCase() + key.slice(1),
    teams: SEED_ORDER.map((seed) => {
      const list = slots[`${key}-${seed}`];
      if (!list) {
        missing.push({ region: key, seed });
        return null;
      }
      return {
        seed,
        name: list.length > 1 ? list.map((t) => t.abbr).join("/") : list[0].name,
        abbr: list.map((t) => t.abbr).join("/"),
        ids: list.map((t) => t.id),
        color: list[0].color || "#555555",
        alt: list[0].alt || "#ffffff",
      };
    }),
  }));
  // Until tip times are set ESPN lists games at midnight, so assume noon Eastern on the first day.
  const first = games.filter((g) => g.round === 0);
  const tips = first.filter((g) => g.timeSet).map((g) => g.start).sort();
  const day = first.map((g) => g.date).sort()[0];
  const noon = day && `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}T16:00:00Z`;
  return { regions, missing, firstTip: tips[0] || noon || null };
}
