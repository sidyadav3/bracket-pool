import test from "node:test";
import assert from "node:assert/strict";
import { teamStyle } from "../src/lib/format.js";

test("schools' own colours win over ESPN's, for a game's team or a bracket slot", () => {
  const unc = { "--team": "#7bafd4", "--team-alt": "#ffffff", "--team-ink": "#0b0c0d" };
  assert.deepEqual(teamStyle({ id: "153", color: "#7bafd4", alt: "#13294b" }), unc);
  assert.deepEqual(teamStyle({ ids: ["153"], color: "#7bafd4", alt: "#13294b" }), unc);
});
test("a school not on the list keeps ESPN's, or plain ones", () => {
  assert.equal(teamStyle({ id: "999999", color: "#123456", alt: null })["--team"], "#123456");
  assert.equal(teamStyle({ id: "999999" })["--team-alt"], "#ffffff");
});
