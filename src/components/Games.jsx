import Num from "./Num.jsx";
import Logo from "./Logo.jsx";
import { Live } from "./Icons.jsx";
import { usePool } from "../lib/pool.jsx";
import { names, roundOf, teamStyle, tipTime } from "../lib/format.js";

export function useBackers() {
  const { entries, locked } = usePool();
  return (g, slot) => (locked && g.key && slot ? entries.filter((e) => e.picks[g.key] === slot).map((e) => e.name) : []);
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
        <div className="bb-id"><Logo id={t.id} size={88} onColor /><span className="bb-seed">{t.seed ?? field[t.slot]?.seed}</span><h2>{t.name}</h2></div>
        <Num value={g.state === "pre" ? "" : t.score} height={132} label={g.state === "pre" ? "No score yet" : `${t.name} ${t.score}`} />
        <p className="bb-backers">{!locked ? "" : mine.length ? <><b>{mine.length}</b> picked them: {names(mine)}</> : g.key ? "Nobody picked them here" : ""}</p>
      </div>
    );
  };
  return (
    <section className={`bb ${g.state === "in" ? "is-live" : ""}`} aria-label={`${g.teams[0].name} against ${g.teams[1].name}`}>
      {side(g.teams[0])}
      <div className="bb-mid">
        {g.state === "in" && <Live />}
        <p className="bb-label">{label(g, season.year)}</p>
        {g.state === "in" && <><Num value={g.clock} height={46} live /><p className="bb-state live">{g.detail.includes("Half") ? "Halftime" : periodName(g.period)}</p></>}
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
  const status = g.state === "in" ? (g.detail.includes("Half") ? "Halftime" : `${periodName(g.period)}, ${g.clock}`) : g.state === "pre" ? tipTime(g) : g.detail || "Final";
  return (
    <article className={`gc ${g.state === "in" ? "is-live" : ""}`}>
      <header><span>{label(g, season.year)}</span><b>{g.state === "in" && <Live />}{status}</b></header>
      {g.teams.map((t, i) => {
        const mine = backers(g, t.slot);
        return (
          <div key={i} className={`gc-team ${g.state === "post" ? (t.won ? "won" : "lost") : ""}`} style={teamStyle(t)}>
            <span className="gc-seed">{t.seed}</span>
            <Logo id={t.id} size={32} />
            <span className="gc-name">{t.name}{g.key && <small title={mine.join(", ")}>{mine.length ? `${mine.length} picked` : ""}</small>}</span>
            {g.state !== "pre" && <Num value={t.score} height={26} live={g.state === "in"} />}
          </div>
        );
      })}
    </article>
  );
}
