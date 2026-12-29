import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import Bracket from "../components/Bracket.jsx";
import EntryList from "../components/EntryList.jsx";
import { Loading } from "../components/Icons.jsx";
import { GameCard } from "../components/Games.jsx";
import Num from "../components/Num.jsx";
import StandingsTable from "../components/Standings.jsx";
import { usePool } from "../lib/pool.jsx";
import { ROUNDS } from "../lib/bracket.js";
import { dayFromYmd } from "../lib/format.js";

export function Standings() {
  const { season, locked, results, finalTotal, entryList, entries } = usePool();
  const [params, setParams] = useSearchParams();
  const extras = locked ? entries.some((e) => e.is_main === false) : entryList?.some((r) => r.main === false);
  const all = !!extras && params.get("show") === "all";
  const show = (v) => setParams(v ? { show: "all" } : {}, { replace: true });
  return (
    <>
      <div className="page-head"><h1>Standings</h1>
        {locked && <p>{results.champ ? `Final. The championship game total was ${finalTotal ?? "not recorded"}, which settles ties.` : "The pale bar shows how many points each bracket can still reach."}</p>}
      </div>
      {extras && (
        <div className="seg" role="group" aria-label="Brackets to show">
          <button type="button" aria-pressed={!all} onClick={() => show(false)}>Main brackets</button>
          <button type="button" aria-pressed={all} onClick={() => show(true)}>All brackets</button>
        </div>
      )}
      {all && locked && <p className="seg-note">Just for fun. Only main brackets can win the pool.</p>}
      {locked ? <StandingsTable full all={all} /> : <div className="box"><EntryList all={all} /></div>}
    </>
  );
}

export function Scores() {
  const { games, scoreStatus } = usePool();
  const dates = [...new Set(games.map((g) => g.date))].sort();
  const current = dates.find((d) => games.some((g) => g.date === d && g.state === "in"))
    || dates.find((d) => games.some((g) => g.date === d && g.state === "pre")) || dates.at(-1);
  const [picked, setPicked] = useState(null);
  const date = dates.includes(picked) ? picked : current;
  // Bring the opening day into view; on a phone the row is wider than the screen.
  const row = useRef(null);
  useEffect(() => {
    const el = row.current, on = el?.querySelector('[aria-pressed="true"]');
    if (on) el.scrollLeft += on.getBoundingClientRect().left - el.getBoundingClientRect().left - (el.clientWidth - on.offsetWidth) / 2;
  }, [current, dates.length]);
  const rank = { in: 0, pre: 1, post: 2, off: 3 };
  const shown = games.filter((g) => g.date === date).sort((a, b) => rank[a.state] - rank[b.state] || a.start.localeCompare(b.start));
  return (
    <>
      <div className="page-head"><h1>Scores</h1>
        <p role="status">{scoreStatus === "stale" ? "ESPN isn't answering right now, so some scores may be behind. Trying again." : "Updates by itself while games are on."}</p>
      </div>
      {!dates.length && (scoreStatus === "loading" ? <Loading>Loading scores</Loading> : <p className="note">No games scheduled yet.</p>)}
      <div ref={row} className="days" role="group" aria-label="Day">
        {dates.map((d) => <button key={d} type="button" aria-pressed={d === date} onClick={() => setPicked(d)}><b>{Number(d.slice(6))}</b>{new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-01T12:00Z`).toLocaleDateString([], { month: "short", timeZone: "UTC" })}</button>)}
      </div>
      {date && <h2 className="day-name">{dayFromYmd(date)}</h2>}
      <div className="gc-grid">{shown.map((g) => <GameCard key={g.id} game={g} />)}</div>
    </>
  );
}

export function Results() {
  const { results, season } = usePool();
  return (
    <>
      <div className="page-head"><h1>{season.year} bracket</h1><p>{Object.keys(results).length} of 63 games decided.</p></div>
      <Bracket picks={results} showScores />
    </>
  );
}

export function Entry() {
  const { id } = useParams();
  const { ranked, extras, locked, season, teams, results } = usePool();
  // Before the database setup, ids are encoded names, which the router decodes.
  const e = [...ranked, ...extras].find((r) => r.id === id || r.id === encodeURIComponent(id));
  if (!e) return <div className="page-head"><h1>Bracket not found</h1><p>{locked ? "It may have been removed." : "Other people's brackets stay hidden until the first game tips off."} <Link to={`/${season.year}/standings`}>Back to standings</Link></p></div>;
  const over = !!results.champ;
  return (
    <>
      <div className="page-head entry-head">
        <div><h1>{e.name}</h1><p>{e.by && e.by !== e.name && `${e.by}'s bracket. `}Picked {teams[e.picks.champ]?.name || "no one"} to win it all. Tiebreaker {e.tiebreaker ?? "not set"}.{!e.rank && " An extra bracket, so it isn't on the leaderboard."}</p></div>
        <dl className="stats">
          {e.rank && <div><dt>Place</dt><dd><Num value={e.rank} height={44} /></dd></div>}
          <div><dt>Points</dt><dd><Num value={e.total} height={44} /></dd></div>
          <div><dt>{over ? "Right" : "Max"}</dt><dd><Num value={over ? e.correct : e.max} height={44} /></dd></div>
        </dl>
      </div>
      <ul className="by-round box">{ROUNDS.map((r, i) => <li key={r}>{r}<b>{e.byRound[i]}</b></li>)}</ul>
      <Bracket picks={e.picks} graded />
    </>
  );
}
