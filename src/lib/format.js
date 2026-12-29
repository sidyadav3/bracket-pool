import { teamColors } from "./teamColors.js";

/** Readable text colour for a team-coloured background. */
export function ink(hex) {
  const n = parseInt((hex || "#333333").slice(1), 16);
  const lin = [n >> 16, (n >> 8) & 255, n & 255].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2] > 0.18 ? "#0b0c0d" : "#ffffff";
}
export function teamStyle(t) {
  if (!t) return undefined;
  const [main, second] = teamColors(t);
  return { "--team": main, "--team-alt": second, "--team-ink": ink(main) };
}
export const time = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const day = (iso) => new Date(iso).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
export const dayTime = (iso) => new Date(iso).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
/** ESPN groups games by US Eastern date, given as YYYYMMDD. */
export const dayFromYmd = (s) =>
  new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}T12:00:00Z`).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
/** "Mar 18 and 19", from two YYYYMMDD dates. */
export const daySpan = (a, b) => {
  const at = (s) => new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}T12:00:00Z`);
  const f = (s, o) => at(s).toLocaleDateString([], { ...o, timeZone: "UTC" });
  if (a === b) return f(a, { weekday: "short", month: "short", day: "numeric" });
  return `${f(a, { month: "short", day: "numeric" })} and ${a.slice(4, 6) === b.slice(4, 6) ? Number(b.slice(6)) : f(b, { month: "short", day: "numeric" })}`;
};
export const roundOf = (g) => g.headline.split(" - ").at(-1).replace("1st Round", "Round of 64").replace("2nd Round", "Round of 32");
/** Roughly how wide a team's name is on the main board, in ems, so its size can be set to fit one line. */
export const nameWidth = (name) => [...name.toUpperCase()].reduce((w, c) => w + (c === "W" ? 0.66 : c === "M" ? 0.59 : /[IJ1 '().]/.test(c) ? 0.25 : 0.48), 0);
/** ESPN says "Halftime" at the break, but "5:32 - 2nd Half" during play. */
export const isHalftime = (g) => /^half/i.test(g.detail);
export const tipTime = (g) => (g.timeSet ? time(g.start) : "Time to be set");
/** The first name of whoever a bracket belongs to, or the bracket's own name if nobody has said. */
export const firstName = (e) => e.by?.trim().split(/\s+/)[0] || e.name;
export const names = (list) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);
