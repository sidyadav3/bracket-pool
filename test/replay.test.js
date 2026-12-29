// Replays the real 2026 tournament and checks the scoring against what was entered by hand.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as B from "../src/lib/bracket.js";
import * as S from "../src/lib/scores.js";

const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
const regions = read("../src/data/field2026.json");
const manual = read("./fixtures/results2026.json");
const events = read("./fixtures/espn2026.json");
const games = events.map(({ date, event }) => S.parseEvent(event, date));
const placed = S.placeGames(games, regions);
const { results, finalTotal } = S.resultsFrom(placed);

test("tournament dates", () => {
  assert.deepEqual(S.tournamentDates(2026), [...new Set(events.map((e) => e.date))].sort());
  assert.equal(S.tournamentDates(2027).at(-1), "20270405");
});

test("ESPN reproduces all 63 results entered by hand", () => {
  assert.equal(Object.keys(results).length, 63);
  assert.deepEqual(results, B.normalizePicks(manual, regions));
  assert.equal(finalTotal, 132);
});

test("field import rebuilds the 2026 bracket", () => {
  const f = S.buildField(games, regions.map((r) => r.key));
  assert.deepEqual(f.missing, []);
  assert.deepEqual(f.regions.map((r) => r.teams.map((t) => t.ids)), regions.map((r) => r.teams.map((t) => t.ids)));
});

test("field import before the Opening Round keeps both teams in a slot", () => {
  const before = games
    .filter((g) => g.opening || /1st Round/.test(g.headline))
    .map((g) => (g.opening ? { ...g, state: "pre", teams: g.teams.map((t) => ({ ...t, won: false })) } : g))
    .map((g) => (g.opening ? g : { ...g, teams: g.teams.map((t) => (["47", "2504", "251", "193"].includes(t.id) ? { ...t, id: "-2", name: "TBD" } : t)) }));
  const f = S.buildField(before, regions.map((r) => r.key));
  assert.deepEqual(f.missing, []);
  assert.deepEqual(f.regions[3].teams[1].ids, ["47", "2378"]);
  assert.equal(Object.keys(S.resultsFrom(S.placeGames(games, f.regions)).results).length, 63);
});

test("a team missing from the import is placed by its first-round opponent", () => {
  const gaps = regions.map((r) => ({ ...r, teams: r.teams.map((t) => (t.seed === 11 || t.seed === 16 ? { ...t, ids: [] } : t)) }));
  assert.deepEqual(S.resultsFrom(S.placeGames(games, gaps)).results, results);
});

test("ESPN placeholders for a field not yet announced", () => {
  const tbd = { team: { id: "-1", shortDisplayName: "TBD", abbreviation: "TBD" }, curatedRank: { current: 99 }, score: "0" };
  const make = (h) => S.parseEvent({ id: "1", date: "2027-03-18T04:00Z", status: { type: { state: "pre" } }, competitions: [{ timeValid: false, notes: [{ headline: `NCAA Men's Basketball Championship - ${h}` }], competitors: [tbd, tbd] }] }, "20270318");
  const g = [make("Opening Round"), make("1st Round")];
  assert.deepEqual([g[0].opening, g[1].opening, g[1].round, g[1].teams[0].seed], [true, false, 0, null]);
  const f = S.buildField(g, regions.map((r) => r.key));
  assert.equal(f.missing.length, 64);
  assert.equal(f.firstTip, "2027-03-18T16:00:00Z");
});

test("changing a pick clears only what depended on it", () => {
  let p = B.normalizePicks(manual, regions);
  p = B.applyPick(p, "midwest-0-0", "midwest-16", regions);
  for (const k of ["midwest-1-0", "midwest-2-0", "midwest-3-0", "ff-1", "champ"]) assert.equal(p[k], undefined);
  assert.equal(p["ff-0"], "east-2");
  assert.equal(B.countPicks(p), 58);
});

test("perfect and empty brackets", () => {
  assert.equal(B.scoreEntry(results, results, regions).total, B.MAX_POINTS);
  assert.equal(B.scoreEntry(results, {}, regions).max, B.MAX_POINTS);
  const e = B.scoreEntry({}, results, regions);
  assert.deepEqual([e.total, e.max], [0, 0]);
});

test("tiebreaker decides ties, and true ties share a rank", () => {
  const e = (name, tiebreaker) => ({ name, tiebreaker, picks: results });
  const r = B.rankEntries([e("a", 150), e("b", 130), e("c", 134), e("d", null)], results, regions, 132);
  assert.deepEqual(r.map((x) => [x.name, x.rank]), [["b", 1], ["c", 1], ["a", 3], ["d", 4]]);
});

test("an override wins and invalid later results are dropped", () => {
  const all = B.buildGames(regions);
  const m = S.mergeResults(results, { "midwest-0-0": "midwest-16" }, regions, all);
  assert.equal(m["midwest-0-0"], "midwest-16");
  assert.equal(m["midwest-1-0"], undefined);
  assert.equal(m.champ, undefined);
});
