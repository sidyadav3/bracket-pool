import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BigBoard } from "./Games.jsx";
import { lineup } from "../lib/featured.js";

export function useLineup(live) {
  const [state, setState] = useState({ ids: [], shown: null });
  const next = lineup(state, live);
  const changed = next.shown !== state.shown || next.ids.join() !== state.ids.join();
  useEffect(() => { if (changed) setState(next); });
  return { games: next.ids.map((id) => live.find((g) => g.id === id)), shown: next.shown, show: (id) => setState({ ...next, shown: id }) };
}

/** Every live game, one at a time: swipe on a phone, arrows or dots on a computer. */
export default function Featured({ games, shown, show }) {
  const track = useRef(null);
  const at = games.findIndex((g) => g.id === shown);
  const ids = games.map((g) => g.id).join();

  // When a game joins or finishes, stay on the one being watched.
  useLayoutEffect(() => {
    const el = track.current;
    el.scrollTo({ left: at * el.clientWidth, behavior: "instant" });
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps

  const onScroll = () => {
    const el = track.current;
    const g = games[Math.round(el.scrollLeft / el.clientWidth)];
    if (g && g.id !== shown) show(g.id);
  };
  const go = (i) => {
    const el = track.current;
    el.scrollTo({ left: i * el.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  return (
    <section aria-label="Live games">
      <div className="feat" ref={track} onScroll={onScroll} tabIndex={games.length > 1 ? 0 : undefined}>
        {games.map((g) => <BigBoard key={g.id} game={g} />)}
      </div>
      {games.length > 1 && (
        <div className="feat-nav">
          <button type="button" className="feat-arrow" aria-label="Previous game" disabled={at === 0} onClick={() => go(at - 1)}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M8 1 3 6l5 5" /></svg></button>
          {games.map((g, i) => <button type="button" className="feat-dot" key={g.id} aria-label={`${g.teams[0].name} against ${g.teams[1].name}`} aria-current={i === at || undefined} onClick={() => go(i)} />)}
          <button type="button" className="feat-arrow" aria-label="Next game" disabled={at === games.length - 1} onClick={() => go(at + 1)}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m4 1 5 5-5 5" /></svg></button>
        </div>
      )}
    </section>
  );
}
