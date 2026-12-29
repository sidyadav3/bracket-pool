import Num from "./Num.jsx";
import Logo from "./Logo.jsx";
import { Check, Live } from "./Icons.jsx";
import { usePool } from "../lib/pool.jsx";
import { daySpan, isHalftime, names, nameWidth, roundOf, teamStyle, tipTime } from "../lib/format.js";
import { roundDates } from "../lib/scores.js";

export function useBackers() {
  const { board, locked } = usePool();
  return (g, slot) => (locked && g.key && slot ? board.filter((e) => e.picks[g.key] === slot).map((e) => e.name) : []);
}

const periodName = (p) => (p > 2 ? `OT${p > 3 ? p - 2 : ""}` : p === 1 ? "1st half" : "2nd half");
const label = (g, year) => (g.key === "champ" ? `${year} National Championship` : g.region ? `${g.region[0].toUpperCase()}${g.region.slice(1)}, ${roundOf(g)}` : roundOf(g));

/** The main board: one game, big. */
export function BigBoard({ game: g }) {
  const backers = useBackers();
  const { teams: field, locked, season } = usePool();
  const side = (t) => {
    const mine = backers(g, t.slot);
    return (
      <div className={`bb-team ${g.state === "post" && !t.won ? "lost" : ""}`} style={teamStyle(t)}>
        <div className="bb-id"><span className="bb-logo"><span><Logo id={t.id} size={88} onColor={g.state !== "post" || t.won} />{g.state === "post" && t.won && <Check />}</span></span><span className="bb-seed">{t.seed ?? field[t.slot]?.seed}</span><h2>{t.name}</h2></div>
        <Num value={g.state === "pre" ? "" : t.score} height={132} label={g.state === "pre" ? "No score yet" : `${t.name} ${t.score}`} />
        <p className="bb-backers">{!locked ? "" : mine.length ? <><b>{mine.length}</b> picked them: {names(mine)}</> : g.key ? "Nobody picked them here" : ""}</p>
      </div>
    );
  };
  return (
    <section className={`bb ${g.state === "in" ? "is-live" : ""}`} aria-label={`${g.teams[0].name} against ${g.teams[1].name}`}
      style={{ "--ems": Math.max(...g.teams.map((t) => nameWidth(t.name))).toFixed(2) }}>
      {side(g.teams[0])}
      <div className="bb-mid">
        {g.state === "in" && <Live />}
        <p className="bb-label">{label(g, season.year)}</p>
        {g.state === "in" && <><Num value={g.clock} height={46} live /><p className="bb-state live">{isHalftime(g) ? "Halftime" : periodName(g.period)}</p></>}
        {g.state === "post" && <p className="bb-state">{g.detail || "Final"}</p>}
        {g.state === "pre" && <p className="bb-state">{tipTime(g)}</p>}
        {g.state === "off" && <p className="bb-state">{g.detail}</p>}
        <p className="bb-venue">{[g.venue, g.tv].filter(Boolean).join(" · ")}</p>
      </div>
      {side(g.teams[1])}
    </section>
  );
}

export function GameCard({ game: g }) {
  const { season } = usePool();
  const backers = useBackers();
  const status = g.state === "in" ? (isHalftime(g) ? "Halftime" : `${periodName(g.period)}, ${g.clock}`) : g.state === "pre" ? tipTime(g) : g.detail || "Final";
  return (
    <article className={`gc ${g.state === "in" ? "is-live" : ""}`}>
      <header><span>{label(g, season.year)}</span><b>{g.state === "in" && <Live />}{status}</b></header>
      {g.teams.map((t, i) => {
        const mine = backers(g, t.slot);
        return (
          <div key={i} className={`gc-team ${g.state === "post" ? (t.won ? "won" : "lost") : ""}`} style={teamStyle(t)}>
            <span className="gc-seed">{t.seed}</span>
            <Logo id={t.id} size={32} />
            <span className="gc-name">{t.name}{g.state === "post" && t.won && <Check />}{g.key && <small title={mine.join(", ")}>{mine.length ? `${mine.length} picked` : ""}</small>}</span>
            {g.state !== "pre" && <Num value={t.score} height={26} live={g.state === "in"} />}
          </div>
        );
      })}
    </article>
  );
}

/** The next few games. With no matchups known yet, the dates of the rounds still to come. */
export function Upcoming({ games }) {
  const { season, upcoming, results, now } = usePool();
  if (games.length) {
    return (
      <ul className="up-list">
        {games.map((g) => (
          <li key={g.id}>
            <div>{g.teams.map((t, i) => <p key={i}><span className="gc-seed">{t.seed}</span><Logo id={t.id} size={24} /><b>{t.name}</b></p>)}</div>
            <p className="up-when"><b>{g.timeSet ? new Date(g.start).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) : daySpan(g.date, g.date)}</b>{tipTime(g)}{g.tv && <span>{g.tv}</span>}</p>
          </li>
        ))}
      </ul>
    );
  }
  const year = results.champ ? upcoming?.year : season.year;
  const today = new Date(now).toLocaleDateString("en-CA", { timeZone: "America/New_York" }).replaceAll("-", "");
  const rounds = year ? roundDates(year).filter(([, , last]) => last >= today) : [];
  if (!rounds.length) return <p className="note">No more games this season.</p>;
  return (
    <>
      <ul className="up-list">{rounds.map(([name, a, b]) => <li key={name}><b>{name}</b><span>{daySpan(a, b)}</span></li>)}</ul>
      <p className="note">Expected {year} dates. Matchups appear here once they're set.</p>
    </>
  );
}
