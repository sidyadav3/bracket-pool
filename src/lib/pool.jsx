import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import field2026 from "../data/field2026.json";
import { buildGames, eliminated, normalizePicks, rankEntries } from "./bracket.js";
import { mergeResults, resultsFrom } from "./scores.js";
import { run, supabase } from "./supabase.js";
import { useScores } from "./useScores.js";

const Pool = createContext(null);
export const usePool = () => useContext(Pool);

// Before supabase/setup.sql has been run, show last year's pool read-only from the original tables.
async function loadOriginalTables() {
  const [players, results] = await Promise.all([
    run(supabase.from("players").select("*").order("created_at")),
    run(supabase.from("results").select("data").eq("id", "current")),
  ]);
  return {
    seasons: [{ year: 2026, regions: field2026, locks_at: "2026-03-19T16:15:00Z", results: results[0]?.data || {}, final_total: null }],
    entries: players.map((p) => ({
      id: encodeURIComponent(p.name), season: 2026, user_id: null, name: p.name,
      picks: p.bracket || {}, tiebreaker: p.bracket?.tiebreaker ?? null,
    })),
  };
}

const tableMissing = (e) => e?.code === "PGRST205" || e?.code === "42P01";

export function PoolProvider({ children }) {
  const { pathname } = useLocation();
  const [data, setData] = useState(null); // { seasons, entries }
  const [setupNeeded, setSetupNeeded] = useState(false);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [toast, setToast] = useState(null);

  const reload = useCallback(async () => {
    try {
      const [seasons, entries] = await Promise.all([
        run(supabase.from("seasons").select("*").order("year")),
        run(supabase.from("entries").select("*").order("created_at")),
      ]);
      setData({ seasons, entries });
      setSetupNeeded(false);
      setError(null);
    } catch (e) {
      try {
        if (!tableMissing(e)) throw e;
        setData(await loadOriginalTables());
        setSetupNeeded(true);
        setError(null);
      } catch (e2) {
        setError(e2);
      }
    }
  }, []);

  useEffect(() => {
    // Keep this callback synchronous: awaiting Supabase inside it can deadlock.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser((u) => (u?.id === session?.user?.id ? u : session?.user ?? null));
      setAuthReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadProfile = useCallback(async () => {
    if (!user) return setProfile(null);
    const { data: rows } = await supabase.from("profiles").select("*").eq("id", user.id);
    setProfile(rows?.[0] ?? null);
  }, [user]);

  // What you may see depends on who you are, so reload whenever that changes.
  useEffect(() => {
    if (!authReady) return;
    reload();
    loadProfile();
  }, [authReady, user, reload, loadProfile]);

  useEffect(() => {
    if (setupNeeded) return;
    const ch = supabase.channel("pool")
      .on("postgres_changes", { event: "*", schema: "public", table: "entries" }, reload)
      .on("postgres_changes", { event: "*", schema: "public", table: "seasons" }, reload)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [setupNeeded, reload]);

  const notify = useCallback((text, bad = false) => setToast({ text, bad, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const seasons = data?.seasons ?? [];
  const ready = seasons.filter((s) => s.regions);
  const urlYear = Number(pathname.split("/")[1]) || null;
  const season = ready.find((s) => s.year === urlYear) || ready.at(-1) || null;
  const upcoming = seasons.findLast((s) => !s.regions && s.year > (ready.at(-1)?.year ?? 0)) || null;

  // Brackets close the moment games tip off, even if the page has been open for hours.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  const lockTime = season?.locks_at ? new Date(season.locks_at).getTime() : null;
  const locked = lockTime != null && now >= lockTime;
  useEffect(() => { if (locked && data) reload(); }, [locked]); // everyone's picks become readable at lock

  const { games, status: scoreStatus } = useScores(season?.year, season?.regions);

  // Whose bracket is whose. The database shares only names here, never picks or emails.
  const [list, setList] = useState(null); // { year, rows }
  const year = season?.year;
  useEffect(() => {
    if (!year || setupNeeded) return;
    let stale = false;
    run(supabase.rpc("entry_list", { y: year })).catch(() => []).then((rows) => { if (!stale) setList({ year, rows }); });
    return () => { stale = true; };
  }, [year, data, setupNeeded, profile?.display_name]);
  const entryList = list && list.year === year ? list.rows : null;

  const derived = useMemo(() => {
    if (!season) return null;
    const { regions } = season;
    const all = buildGames(regions);
    const live = resultsFrom(games);
    const overrides = normalizePicks(season.results, regions);
    const results = mergeResults(live.results, overrides, regions, all);
    const finalTotal = season.final_total ?? live.finalTotal;
    const teams = {};
    for (const r of regions) for (const t of r.teams) teams[`${r.key}-${t.seed}`] = { ...t, id: t.ids.length === 1 ? t.ids[0] : null, slot: `${r.key}-${t.seed}`, region: r.key };
    // Once an Opening Round game is settled, show the team that came through instead of the pair.
    for (const g of games) for (const t of g.key ? g.teams : []) {
      const slot = teams[t.slot];
      if (slot && !slot.id) Object.assign(slot, { id: t.id, name: t.name, abbr: t.abbr, color: t.color || slot.color, alt: t.alt || slot.alt });
    }
    const owner = Object.fromEntries((entryList || []).map((r) => [r.id, r.player]));
    const entries = data.entries
      .filter((e) => e.season === season.year)
      .map((e) => ({ ...e, by: owner[e.id], picks: normalizePicks(e.picks, regions) }));
    // Each person's main bracket plays for the leaderboard; their others are scored but not ranked.
    // is_main is missing until the latest supabase/setup.sql has been run, and then every bracket counts.
    const board = entries.filter((e) => e.is_main !== false);
    const total = results.champ ? finalTotal : null;
    return {
      regions, teams, allGames: all, overrides, results, finalTotal, entries, board,
      out: eliminated(results, regions),
      ranked: rankEntries(board, results, regions, total),
      rankedAll: rankEntries(entries, results, regions, total),
      extras: rankEntries(entries.filter((e) => e.is_main === false), results, regions, total).map((e) => ({ ...e, rank: null })),
      byKey: Object.fromEntries(games.filter((g) => g.key).map((g) => [g.key, g])),
    };
  }, [season, games, data, entryList]);

  const value = {
    loading: !data && !error, error, setupNeeded, reload, seasons, season, upcoming, locked, now,
    open: !!season && lockTime != null && !locked, games, scoreStatus, entryList, ...derived,
    user, profile, authReady, isAdmin: !!profile?.is_admin, loadProfile, notify, toast,
  };
  return <Pool.Provider value={value}>{children}</Pool.Provider>;
}
