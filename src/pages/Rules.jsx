import Num from "../components/Num.jsx";
import { MAX_POINTS, POINTS, ROUNDS } from "../lib/bracket.js";

const GAMES = [32, 16, 8, 4, 2, 1];
export default function Rules() {
  return (
    <>
      <div className="page-head"><h1>Rules</h1><p>Pick the winner of all 63 games before the first one tips off.</p></div>
      <div className="box"><table className="rules">
        <thead><tr><th scope="col">Round</th><th scope="col" className="num">Games</th><th scope="col" className="num">Points each</th></tr></thead>
        <tbody>{ROUNDS.map((r, i) => <tr key={r}><th scope="row">{r}</th><td className="num">{GAMES[i]}</td><td className="num"><Num value={POINTS[i]} height={30} /></td></tr>)}</tbody>
      </table></div>
      <div className="prose box">
        <p>A perfect bracket is worth {MAX_POINTS} points. Opening Round games, played to get down to 64 teams, don't count. If a slot shows two teams, such as HOW/UMBC, you're picking whichever one wins its Opening Round game.</p>
        <h2>Ties</h2>
        <p>Everyone guesses the combined score of the championship game. If brackets finish level, the closest guess wins, over or under. If the guesses are equally close, the brackets share the place.</p>
        <h2>More than one bracket</h2>
        <p>Fill out as many as you like, each with its own name. Only one counts on the leaderboard: your first, unless you choose another on the My brackets page. You can switch until brackets close. The standings can show just the main brackets or all of them.</p>
        <h2>Changing your mind</h2>
        <p>You can edit any of your brackets until they close, when the first game tips off. Until then only you and the pool admin can see your picks; after that everyone can.</p>
      </div>
    </>
  );
}
