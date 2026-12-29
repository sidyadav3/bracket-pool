import { useEffect, useMemo, useRef, useState } from "react";
import { fetchDay, placeGames, tournamentDates } from "./scores.js";

// ESPN's feed refreshes about every 10 seconds. It's unofficial, so we check less often than that to stay polite.
const LIVE_MS = 30_000;
const IDLE_MS = 60_000;
const SWEEP_MS = 5 * 60_000; // recheck every unfinished day, to catch schedule changes
const GIVE_UP_MS = 10_000;
const cacheKey = (date) => `pm-scores-2-${date}`;

const readCache = (date) => {
  try { return JSON.parse(localStorage.getItem(cacheKey(date))); } catch { return null; }
};
const isDone = (games) => games?.length > 0 && games.every((g) => g.state === "post");

/** Loads every tournament day once, then keeps checking the days with games under way. */
export function useScores(year, regions) {
  const [days, setDays] = useState({});
  const [status, setStatus] = useState("loading"); // loading | ok | stale
  const daysRef = useRef({});

  useEffect(() => {
    daysRef.current = {};
    setDays({});
    setStatus("loading");
    if (!year || !regions) return;
    const abort = new AbortController();
    const dates = tournamentDates(year);

    // Resolves to false if any day couldn't be loaded.
    async function load(list) {
      if (!list.length) return true;
      const request = new AbortController();
      const cancel = () => request.abort();
      const giveUp = setTimeout(cancel, GIVE_UP_MS);
      abort.signal.addEventListener("abort", cancel);
      const got = await Promise.allSettled(list.map((d) => fetchDay(d, request.signal)));
      clearTimeout(giveUp);
      abort.signal.removeEventListener("abort", cancel);
      if (abort.signal.aborted) return true;
      const next = { ...daysRef.current };
      got.forEach((r, i) => {
        if (r.status !== "fulfilled") return;
        next[list[i]] = r.value;
        // Finished days never change, so keep them for next time.
        if (isDone(r.value)) try { localStorage.setItem(cacheKey(list[i]), JSON.stringify(r.value)); } catch { /* storage full or blocked */ }
      });
      const changed = JSON.stringify(next) !== JSON.stringify(daysRef.current);
      daysRef.current = next;
      if (changed) setDays(next);
      const failed = got.some((r) => r.status === "rejected");
      setStatus(failed ? "stale" : "ok");
      return !failed;
    }

    const cached = {};
    for (const d of dates) { const c = readCache(d); if (c) cached[d] = c; }
    daysRef.current = cached;
    setDays(cached);

    let timer;
    let busy = false;
    let failures = 0;
    let swept = Date.now();
    async function check(list) {
      if (busy) return;
      busy = true;
      clearTimeout(timer);
      failures = (await load(list)) ? 0 : failures + 1;
      busy = false;
      if (abort.signal.aborted) return;
      // If ESPN is refusing or struggling, ease off to once a minute.
      const wait = failures || due().length ? Math.min(LIVE_MS * 2 ** failures, IDLE_MS) : IDLE_MS;
      if (!document.hidden) timer = setTimeout(poll, wait);
    }
    const unfinished = () => dates.filter((d) => !isDone(daysRef.current[d]));
    // Days with a game on now, or due to start within 15 minutes.
    const due = () => unfinished().filter((d) => {
      const soon = Date.now() + 15 * 60_000;
      return daysRef.current[d]?.some((g) => g.state === "in" || (g.state === "pre" && new Date(g.start) < soon));
    });
    function poll() {
      if (Date.now() - swept < SWEEP_MS) return check(dates.filter((d) => !daysRef.current[d] || due().includes(d)));
      swept = Date.now();
      return check(unfinished());
    }
    // Pause while the page is hidden; catch up the moment it's back.
    const onVisibility = () => (document.hidden ? clearTimeout(timer) : poll());
    const missing = dates.filter((d) => !cached[d]);
    if (missing.length) check(missing); else setStatus("ok");
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      abort.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [year, regions]);

  const games = useMemo(
    () => (regions ? placeGames(Object.values(days).flat(), regions).filter((g) => g.teams.some((t) => Number(t.id) > 0)).sort((a, b) => a.start.localeCompare(b.start)) : []),
    [days, regions]
  );
  return { games, status };
}
