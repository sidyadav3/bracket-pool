import { Live } from "./Icons.jsx";
import { useState } from "react";
import Logo from "./Logo.jsx";
import { usePool } from "../lib/pool.jsx";
import { POINTS, ROUNDS, contestants, pickState } from "../lib/bracket.js";
import { teamStyle } from "../lib/format.js";

const STATE_TEXT = { correct: "correct pick", wrong: "wrong pick", out: "picked, already out", open: "picked" };

function Mark({ state }) {
  if (state === "correct") return <svg className="mark" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5 5 9.5 10 2.5" /></svg>;
  if (state === "wrong" || state === "out") return <svg className="mark" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" /></svg>;
  return null;
}

/**
 * picks: the winners to draw. onPick makes it editable.
 * graded: mark picks right or wrong against the real results.
 */
export default function Bracket({ picks, onPick, graded = false, showScores = false }) {
  const { regions, teams, results, out, byKey, allGames } = usePool();
  const [tab, setTab] = useState(regions[0].key);
  const tabs = [...regions.map((r) => ({ key: r.key, name: r.name })), { key: "finals", name: "Final Four" }];
  const next = tabs[tabs.findIndex((t) => t.key === tab) + 1];

  const game = (key) => {
    const pair = contestants(key, picks, regions);
    const espn = byKey[key];
    const state = graded ? pickState(key, picks, results, out) : null;
    return (
      <div className="bk-game" key={key}>
        <div className={`bk-pair ${espn?.state === "in" ? "is-live" : ""}`}>
          {espn?.state === "in" && <Live />}
          {pair.map((slot, i) => {
            const t = teams[slot];
            const chosen = t && picks[key] === slot;
            const score = showScores && espn && espn.state !== "pre" && t && espn.teams.find((x) => x.slot === slot)?.score;
            const cls = `bk-team ${chosen ? "chosen" : ""} ${chosen && state ? `is-${state}` : ""}`;
            const body = t ? (
              <>
                <span className="bk-seed">{t.seed}</span>
                <Logo id={t.id} size={20} />
                <span className="bk-name">{t.name}</span>
                {typeof score === "number" && <span className="bk-score">{score}</span>}
                {chosen && <Mark state={state} />}
                {chosen && state && <span className="sr">{STATE_TEXT[state]}</span>}
              </>
            ) : <span className="bk-name bk-empty">{onPick ? "Not picked" : "To be decided"}</span>;
            return onPick
              ? <button key={i} type="button" className={cls} style={teamStyle(t)} disabled={!t} aria-pressed={!!chosen} onClick={() => onPick(key, slot)}>{body}</button>
              : <div key={i} className={cls} style={teamStyle(t)}>{body}</div>;
          })}
        </div>
      </div>
    );
  };

  const region = (r, side) => (
    <section key={r.key} className={`bk-region ${side} ${tab === r.key ? "shown" : ""}`} aria-label={`${r.name} region`}>
      <h3>{r.name}</h3>
      <div className="bk-rounds">
        {[0, 1, 2, 3].map((round) => (
          <div key={round} className={`bk-round r${round}`}>
            <div className="bk-round-name">{ROUNDS[round]}<span>{POINTS[round]} pt{POINTS[round] > 1 && "s"}</span></div>
            <div className="bk-games">{allGames.filter((g) => g.region === r.key && g.round === round).map((g) => game(g.key))}</div>
          </div>
        ))}
      </div>
    </section>
  );

  const champ = teams[picks.champ];
  return (
    <div className="bk">
      <div className="bk-tabs" role="group" aria-label="Part of the bracket">
        {tabs.map((t) => {
          const mine = allGames.filter((g) => (g.region || "finals") === t.key);
          const left = onPick ? mine.filter((g) => !picks[g.key]).length : 0;
          return <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>{t.name}{onPick && <small>{left ? `${left} left` : "done"}</small>}</button>;
        })}
      </div>
      <div className="bk-board">
        <div className="bk-side">{region(regions[0], "left")}{region(regions[1], "left")}</div>
        <section className={`bk-finals ${tab === "finals" ? "shown" : ""}`} aria-label="Final Four and championship">
          <div className="bk-final-game"><h3>{regions[0].name} v {regions[1].name}<span>{POINTS[4]} pts</span></h3>{game("ff-0")}</div>
          <div className="bk-final-game bk-title">
            <h3>Championship<span>{POINTS[5]} pts</span></h3>
            {game("champ")}
            <div className="bk-champ" style={teamStyle(champ)} data-set={!!champ}>
              {champ && <Logo id={champ.id} size={72} onColor />}<span>Champion</span><strong>{champ ? champ.name : "Open"}</strong>
            </div>
          </div>
          <div className="bk-final-game"><h3>{regions[2].name} v {regions[3].name}<span>{POINTS[4]} pts</span></h3>{game("ff-1")}</div>
        </section>
        <div className="bk-side">{region(regions[2], "right")}{region(regions[3], "right")}</div>
      </div>
      {onPick && next && (
        <button type="button" className="btn bk-next" onClick={() => { setTab(next.key); document.querySelector(".bk")?.scrollIntoView(); }}>Next: {next.name}</button>
      )}
    </div>
  );
}
