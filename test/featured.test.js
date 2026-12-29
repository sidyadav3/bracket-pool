import test from "node:test";
import assert from "node:assert/strict";
import { excitement, lineup } from "../src/lib/featured.js";

const g = (id, [s1, p1], [s2, p2], period, clock, detail = `${clock} - 2nd Half`) =>
  ({ id, start: "2027-03-18T16:00Z", detail, clock, period, teams: [{ seed: s1, score: p1 }, { seed: s2, score: p2 }] });
const finish = g("finish", [8, 70], [9, 69], 2, "1:10");
const upset = g("upset", [3, 40], [14, 47], 2, "12:00");
const close = g("close", [8, 50], [9, 49], 2, "10:00");
const big = g("big", [1, 9], [2, 8], 1, "15:00");
const blowout = g("blowout", [1, 80], [16, 45], 2, "3:00");
const order = (...games) => lineup({ ids: [], shown: null }, games).ids;

test("tight finish, then upset, then close game, then big matchup, then blowout", () => {
  assert.deepEqual(order(blowout, big, close, upset, finish), ["finish", "upset", "close", "big", "blowout"]);
});
test("a one-point game matters more as time runs out, and overtime more still", () => {
  const at = (p, c) => excitement(g("x", [8, 60], [9, 59], p, c));
  assert.ok(at(1, "10:00") < at(2, "10:00") && at(2, "10:00") < at(2, "4:00") && at(2, "4:00") < at(2, "0:20.5") && at(2, "0:20.5") < at(3, "0:20.5"));
});
test("a big matchup leads at tip-off, but not once it's a rout", () => {
  assert.equal(order(g("a", [8, 0], [9, 0], 1, "20:00"), g("b", [1, 0], [2, 0], 1, "20:00"))[0], "b");
  assert.equal(order(g("b", [1, 70], [2, 40], 2, "9:00"), close)[0], "close");
});
test("halftime, short clocks and missing seeds give a number", () => {
  for (const x of [g("h", [1, 30], [2, 30], 1, "0:00", "Halftime"), g("s", [1, 30], [2, 30], 2, "4.2"), g("n", [null, 3], [null, 5], 1, ""), g("z", [1, 0], [2, 0], 0, "0:00")])
    assert.ok(Number.isFinite(excitement(x)), x.id);
});
test("the order holds while games change, and is redone when the shown game ends", () => {
  const first = lineup({ ids: [], shown: null }, [close, big]);
  assert.deepEqual(lineup(first, [close, big, finish]), { ids: ["close", "big", "finish"], shown: "close" });
  assert.deepEqual(lineup({ ids: ["close", "big", "finish"], shown: "big" }, [big, finish]), { ids: ["big", "finish"], shown: "big" });
  assert.deepEqual(lineup({ ids: ["close", "big", "finish"], shown: "close" }, [big, finish]), { ids: ["finish", "big"], shown: "finish" });
  assert.deepEqual(lineup(first, []), { ids: [], shown: null });
});
