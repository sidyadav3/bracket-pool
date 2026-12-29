import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Bracket from "../components/Bracket.jsx";
import Num from "../components/Num.jsx";
import { usePool } from "../lib/pool.jsx";
import { applyPick, countPicks } from "../lib/bracket.js";
import { dayTime } from "../lib/format.js";
import { run, supabase } from "../lib/supabase.js";

export function MyBrackets() {
  const { user, entries, season, open, upcoming, ranked, teams, profile, reload, notify } = usePool();
  const mine = entries.filter((e) => e.user_id === user.id);
  const remove = async (e) => {
    if (!confirm(`Delete "${e.name}"? This can't be undone.`)) return;
    try { await run(supabase.from("entries").delete().eq("id", e.id)); await reload(); notify("Bracket deleted"); } catch (err) { notify(err.message, true); }
  };
  return (
    <>
      <div className="page-head"><h1>{profile ? `${profile.display_name}'s brackets` : "My brackets"}</h1>
        <p>{open ? `Edit until ${dayTime(season.locks_at)}.` : upcoming ? `Brackets for ${upcoming.year} open after Selection Sunday, once the field is set.` : `${season.year} brackets are closed.`}</p>
      </div>
      <ul className="my-list">
        {mine.map((e) => {
          const n = countPicks(e.picks);
          const row = ranked.find((r) => r.id === e.id);
          return (
            <li key={e.id}>
              <Num value={open ? n : row.total} height={48} />
              <div><h2>{e.name}</h2><p>{open ? (n < 63 ? `${63 - n} games still to pick` : e.tiebreaker == null ? "All picked. Tiebreaker missing." : `Complete. ${teams[e.picks.champ]?.name} to win.`) : `Place ${row.rank} of ${ranked.length}`}</p></div>
              {open ? <><Link className="btn btn-main" to={`/my/${e.id}`}>{n < 63 ? "Keep picking" : "Edit"}</Link><button type="button" className="btn" onClick={() => remove(e)}>Delete</button></>
                : <Link className="btn" to={`/${season.year}/brackets/${e.id}`}>View</Link>}
            </li>
          );
        })}
      </ul>
      {open && <Link className={`btn ${mine.length ? "" : "btn-main"}`} to="/my/new">{mine.length ? "Add another bracket" : "Fill out a bracket"}</Link>}
      {!open && !mine.length && <p className="note">You have no brackets for {season.year}. <Link to={`/${season.year}/standings`}>See the standings</Link></p>}
    </>
  );
}

export function Editor() {
  const { id } = useParams();
  const go = useNavigate();
  const { entries, season, regions, open, user, profile, isAdmin, reload, notify } = usePool();
  const existing = entries.find((e) => e.id === id);
  const forOther = isAdmin && new URLSearchParams(location.search).has("other");
  const taken = entries.some((e) => e.user_id === user.id);
  const start = useMemo(() => ({
    name: existing?.name ?? (forOther || taken ? "" : profile?.display_name ?? ""),
    tiebreaker: existing?.tiebreaker ?? "",
    picks: existing?.picks ?? {},
  }), []); // the draft must not reset when live data refreshes
  const [draft, setDraft] = useState(start);
  const [saved, setSaved] = useState(start);
  const [busy, setBusy] = useState(false);
  const dirty = draft !== saved;
  const n = countPicks(draft.picks);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (id !== "new" && !existing) return <div className="page-head"><h1>Bracket not found</h1><p><Link to="/my">Back to my brackets</Link></p></div>;
  if (!open && !isAdmin) return <div className="page-head"><h1>Brackets are closed</h1><p>The first game has tipped off. <Link to={`/${season.year}`}>Follow along</Link></p></div>;

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const sent = draft;
    const row = { name: draft.name.trim(), picks: draft.picks, tiebreaker: draft.tiebreaker === "" ? null : Number(draft.tiebreaker) };
    try {
      if (existing) {
        const rows = await run(supabase.from("entries").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id).select("id"));
        if (!rows.length) throw new Error("Brackets have closed, so this wasn't saved.");
        setSaved(sent);
        await reload();
      } else {
        const rows = await run(supabase.from("entries").insert({ ...row, season: season.year, user_id: forOther ? null : user.id }).select("id"));
        setSaved(sent);
        await reload();
        go(`/my/${rows[0].id}`, { replace: true, state: { editor: "new" } });
      }
      notify(n < 63 ? `Saved. ${63 - n} games still to pick.` : row.tiebreaker == null ? "Saved. Add a tiebreaker when you can." : "Bracket saved. You're in.");
    } catch (err) {
      notify(err.code === "23505" ? "Someone already has a bracket with that name. Try another." : err.code === "42501" ? "Brackets have closed, so this wasn't saved." : err.message, true);
    }
    setBusy(false);
  };

  return (
    <>
      <div className="page-head"><h1>{existing ? "Edit bracket" : "New bracket"}</h1><p>Pick a winner in each game. You can save partway and come back.</p></div>
      <Bracket picks={draft.picks} onPick={(key, slot) => setDraft((d) => ({ ...d, picks: applyPick(d.picks, key, slot, regions) }))} />
      <form className="savebar" onSubmit={save}>
        <div className="sb-count"><Num value={n} height={34} label={`${n} of 63 picked`} /><span>of 63</span></div>
        <label>Bracket name<input required maxLength={40} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
        <label className="sb-tb">Total points in the final<input type="number" inputMode="numeric" min="0" max="400" placeholder="e.g. 136" value={draft.tiebreaker} onChange={(e) => setDraft({ ...draft, tiebreaker: e.target.value })} /></label>
        <button className="btn btn-main" disabled={busy || (!dirty && !!existing)}>{busy ? "Saving" : dirty || !existing ? "Save" : "Saved"}</button>
      </form>
    </>
  );
}
