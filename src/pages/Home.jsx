import { Link } from "react-router-dom";
import Num from "../components/Num.jsx";
import Standings from "../components/Standings.jsx";
import { BigBoard, GameCard } from "../components/Games.jsx";
import { usePool } from "../lib/pool.jsx";
import { dayTime, names } from "../lib/format.js";
import { selectionSunday } from "../lib/scores.js";
import { Trophy } from "../components/Icons.jsx";
import EntryList from "../components/EntryList.jsx";

function NextUp() {
  const { upcoming, open, season, now, user, results } = usePool();
  if (open) {
    const left = Math.max(0, new Date(season.locks_at) - now);
    const hours = Math.floor(left / 3.6e6);
    return (
      <section className="nextup">
        <Num value={hours >= 48 ? Math.floor(hours / 24) : hours} height={64} />
        <div><h2>{hours >= 48 ? "days" : "hours"} left to enter {season.year}</h2><p>Brackets close {dayTime(season.locks_at)}, when the first game tips off.</p></div>
        <Link className="btn btn-main" to={user ? "/my" : "/login"}>{user ? "My brackets" : "Fill out a bracket"}</Link>
      </section>
    );
  }
  if (!upcoming || !results.champ) return null;
  const sunday = selectionSunday(upcoming.year);
  const days = Math.ceil((sunday - now) / 864e5);
  return (
    <section className="nextup">
      <Num value={Math.max(days, 0)} height={64} />
      <div>
        <h2>days to Selection Sunday {upcoming.year}</h2>
        <p>The field is announced {sunday.toLocaleDateString([], { month: "long", day: "numeric", timeZone: "UTC" })}. Brackets open soon after.</p>
      </div>
      {user ? <Link className="btn" to="/my">My brackets</Link> : <Link className="btn btn-main" to="/login" state={{ mode: "up" }}>Sign up</Link>}
    </section>
  );
}

export default function Home() {
  const { games, season, ranked, scoreStatus, locked, results } = usePool();
  const live = games.filter((g) => g.state === "in");
  const done = games.filter((g) => g.state === "post" && g.key);
  const ahead = games.filter((g) => g.state === "pre");
  const main = live[0] || (done.length ? done.at(-1) : ahead[0]);
  const rest = [...live.slice(1), ...(live.length ? ahead.slice(0, 4) : [...ahead.slice(0, 4), ...done.slice(0, -1).reverse()])].filter((g) => g !== main).slice(0, 4);
  const winners = results.champ ? ranked.filter((r) => r.rank === 1) : [];

  return (
    <>
      <h1 className="sr">Price Madness {season.year}</h1>
      <NextUp />
      {main ? <BigBoard game={main} /> : <div className="bb bb-blank">{scoreStatus === "loading" ? "Loading scores" : "No games on the board yet"}</div>}
      <div className="home-grid">
        <section className="box">
          <div className="head"><h2>{winners.length ? <><Trophy />{season.year} Winner{winners.length > 1 && "s"}: {names(winners.map((w) => w.name))}!!!</> : locked ? "Standings" : "Who's in"}</h2>{locked && <Link to={`/${season.year}/standings`}>Full standings</Link>}</div>
          {locked ? <Standings /> : <EntryList />}
        </section>
        <section className="box">
          <div className="head"><h2>{live.length ? "Also on" : ahead.length ? "Coming up" : "Last games"}</h2><Link to={`/${season.year}/scores`}>All scores</Link></div>
          <div className="gc-list">{rest.map((g) => <GameCard key={g.id} game={g} />)}</div>
        </section>
      </div>
    </>
  );
}
