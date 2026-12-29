import { Link } from "react-router-dom";
import Num from "./Num.jsx";
import Logo from "./Logo.jsx";
import { usePool } from "../lib/pool.jsx";
import { MAX_POINTS, ROUNDS_SHORT } from "../lib/bracket.js";
import { teamStyle } from "../lib/format.js";

export default function Standings({ full = false, all = false }) {
  const { ranked, rankedAll, teams, season, results, user, out } = usePool();
  const over = !!results.champ;
  const rows = all ? rankedAll : ranked;
  const players = full && rows.some((r) => r.by);
  return (
    <div className="st-wrap">
      <table className={`st ${full ? "st-full" : ""}`}>
        <thead>
          <tr>
            <th scope="col"><span className="sr">Rank</span></th><th scope="col">Bracket</th>{players && <th scope="col" className="pl">Player</th>}<th scope="col">Champion</th>
            {full && ROUNDS_SHORT.map((r) => <th scope="col" key={r} className="num rd">{r}</th>)}
            {full && <th scope="col" className="num tb">Tiebreak</th>}
            {!over && <th scope="col" className="num">Max</th>}
            <th scope="col" className="num">Points</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const champ = teams[r.picks.champ];
            return (
              <tr key={r.id} className={`${r.rank === 1 && r.total ? "first" : ""} ${user && r.user_id === user.id ? "mine" : ""}`}>
                <td className="st-rank">{r.rank}</td>
                <th scope="row">
                  <Link to={`/${season.year}/brackets/${r.id}`}>{r.name}</Link>{all && r.is_main === false && <span className="extra-tag">Extra</span>}
                  {r.by && r.by !== r.name && <span className="st-by">{r.by}</span>}
                  <span className="st-bar" aria-hidden="true"><i style={{ width: `${(r.max / MAX_POINTS) * 100}%` }} /><b style={{ width: `${(r.total / MAX_POINTS) * 100}%` }} /></span>
                </th>
                {players && <td className="pl">{r.by}</td>}
                <td>{champ ? <span className={`chip ${out.has(champ.slot) ? "is-out" : ""}`} style={teamStyle(champ)}><Logo id={champ.id} size={22} />{champ.name}</span> : "None"}</td>
                {full && r.byRound.map((n, i) => <td key={i} className="num rd">{n}</td>)}
                {full && <td className="num tb">{r.tiebreaker ?? "None"}</td>}
                {!over && <td className="num">{r.max}</td>}
                <td className="num"><Num value={r.total} height={full ? 32 : 28} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
