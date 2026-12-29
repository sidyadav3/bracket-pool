import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

process.env.TZ = "America/Chicago";
const window = {};
vm.runInNewContext(fs.readFileSync(new URL("../public/theme.js", import.meta.url), "utf8"), {
  window, Date, Math, JSON, setInterval() {}, localStorage: { getItem: () => null },
  document: { documentElement: { dataset: {} }, addEventListener() {} },
});
const { now } = window.pmTheme;
const near = (got, want) => assert.ok(Math.abs(got - new Date(want)) < 15 * 60e3, `${new Date(got).toISOString()} is not near ${want}`);

test("switches near the real St. Louis sunrise and sunset, summer and winter", () => {
  near(now(new Date("2027-06-21T03:00:00-05:00")).until, "2027-06-21T05:36:00-05:00");
  near(now(new Date("2027-06-21T12:00:00-05:00")).until, "2027-06-21T20:29:00-05:00");
  near(now(new Date("2026-12-21T03:00:00-06:00")).until, "2026-12-21T07:15:00-06:00");
  near(now(new Date("2026-12-21T12:00:00-06:00")).until, "2026-12-21T16:43:00-06:00");
});

test("light by day, dark by night", () => {
  const at = (t) => now(new Date(`2027-03-18T${t}:00-05:00`)).theme;
  assert.deepEqual(["00:30", "05:00", "09:00", "17:00", "21:00", "23:59"].map(at), ["dark", "dark", "light", "light", "dark", "dark"]);
});
