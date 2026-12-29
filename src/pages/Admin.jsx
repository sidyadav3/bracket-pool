import { useState } from "react";
import { Link } from "react-router-dom";
import Bracket from "../components/Bracket.jsx";
import { usePool } from "../lib/pool.jsx";
import { SEED_ORDER, countPicks } from "../lib/bracket.js";
import { buildField, fetchDay, selectionSunday, tournamentDates } from "../lib/scores.js";
import { dayTime } from "../lib/format.js";
import { run, supabase } from "../lib/supabase.js";

const REGIONS = ["east", "south", "west", "midwest"];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const localInput = (iso) => { const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };

function OpenSeason({ year }) {
  const { reload, notify } = usePool();
  const [rival, setRival] = useState("");
  const [field, setField] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const games = (await Promise.all(tournamentDates(year).slice(0, 4).map((d) => fetchDay(d)))).flat();
      setField(buildField(games, ["east", rival, ...REGIONS.filter((r) => r !== "east" && r !== rival)]));
    } catch (err) { notify(`Couldn't load the field. ${err.message}`, true); }
    setBusy(false);
  };
  // Slots ESPN left blank can be typed in. Scores find those teams through their first opponent.
  const [typed, setTyped] = useState({});
  const nameFor = (m) => (typed[`${m.region}-${m.seed}`] || "").trim();
  const ready = field?.firstTip && field.missing.every(nameFor);
  const regions = () => field.regions.map((r) => ({
    ...r,
    teams: r.teams.map((t, i) => {
      if (t) return t;
      const seed = SEED_ORDER[i];
      const name = nameFor({ region: r.key, seed });
      return { seed, name, abbr: name, ids: [], color: "#555555", alt: "#ffffff" };
    }),
  }));
  const open = async () => {
    setBusy(true);
    try {
      await run(supabase.from("seasons").update({ regions: regions(), locks_at: field.firstTip }).eq("year", year));
      await reload();
      notify(`${year} brackets are open`);
    } catch (err) { notify(err.message, true); }
    setBusy(false);
  };
  return (
    <section className="panel">
      <h2>Open {year}</h2>
      <p>Do this after the field is announced on {selectionSunday(year).toLocaleDateString([], { month: "long", day: "numeric", timeZone: "UTC" })}. It loads all 64 teams from ESPN and sets brackets to close at the first tip-off.</p>
      <form className="row" onSubmit={load}>
        <label>In the Final Four, East plays<select required value={rival} onChange={(e) => { setRival(e.target.value); setField(null); }}><option value="">Choose a region</option>{REGIONS.slice(1).map((r) => <option key={r} value={r}>{cap(r)}</option>)}</select></label>
        <button className="btn" disabled={busy}>Load the field</button>
      </form>
      {field && (field.missing.length > 16 || !field.firstTip
        ? <p role="status">ESPN has {64 - field.missing.length} of 64 places filled so far. Try again once the bracket has been announced.</p>
        : <>
            <div className="field-check">{field.regions.map((r) => <div key={r.key}><h3>{r.name}</h3><ol>{r.teams.filter(Boolean).sort((a, b) => a.seed - b.seed).map((t) => <li key={t.seed} value={t.seed}>{t.name}</li>)}</ol></div>)}</div>
            {field.missing.length > 0 && <>
              <p>ESPN hasn't filled these places yet. Wait and load again, or type the names. For an Opening Round game, enter both teams, like Howard/UMBC.</p>
              <div className="field-check">{field.missing.map((m) => { const k = `${m.region}-${m.seed}`; return <label key={k}>{cap(m.region)} {m.seed}<input maxLength={30} value={typed[k] || ""} onChange={(e) => setTyped({ ...typed, [k]: e.target.value })} /></label>; })}</div>
            </>}
            <p>First tip-off: {dayTime(field.firstTip)}. Check the teams, then open the pool.</p>
            <button type="button" className="btn btn-main" disabled={busy || !ready} onClick={open}>Open {year} brackets</button>
          </>)}
    </section>
  );
}

export default function Admin() {
  const { season, upcoming, entries, overrides, results, finalTotal, reload, notify } = usePool();
  const update = async (patch, done) => {
    try { await run(supabase.from("seasons").update(patch).eq("year", season.year)); await reload(); notify(done); } catch (e) { notify(e.message, true); }
  };
  const remove = async (e) => {
    if (!confirm(`Delete "${e.name}" from ${season.year}? This can't be undone.`)) return;
    try { await run(supabase.from("entries").delete().eq("id", e.id)); await reload(); notify("Bracket deleted"); } catch (err) { notify(err.message, true); }
  };
  const backup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ season, entries, results, finalTotal }, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: `price-madness-${season.year}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const setByHand = Object.keys(overrides).length;
  return (
    <>
      <div className="page-head"><h1>Run the pool</h1><p>Settings for the {season.year} season.</p></div>
      {upcoming && <OpenSeason year={upcoming.year} />}
      <section className="panel">
        <h2>Closing time</h2>
        <form className="row" key={season.locks_at} onSubmit={(e) => { e.preventDefault(); update({ locks_at: new Date(new FormData(e.target).get("at")).toISOString() }, "Closing time saved"); }}>
          <label>{season.year} brackets close<input name="at" type="datetime-local" required defaultValue={season.locks_at ? localInput(season.locks_at) : ""} /></label>
          <button className="btn">Save</button>
        </form>
        <p className="note">After this, everyone's picks are visible and only you can change them.</p>
      </section>
      <section className="panel">
        <h2>Brackets</h2>
        <table className="rules admin-entries"><tbody>{entries.map((e) => (
          <tr key={e.id}><th scope="row">{e.name}</th><td>{e.by}</td><td>{countPicks(e.picks)} of 63{e.is_main === false && ", extra"}</td><td><Link to={`/my/${e.id}`}>Edit</Link></td><td><button type="button" className="linkish" onClick={() => remove(e)}>Delete</button></td></tr>
        ))}</tbody></table>
        <div className="row"><Link className="btn" to="/my/new?other">Add one for someone</Link><button type="button" className="btn" onClick={backup}>Download backup</button></div>
      </section>
      <section className="panel">
        <h2>Results</h2>
        <p>ESPN fills these in. If it gets one wrong or goes quiet, click the winner here and yours counts instead. {setByHand} of {Object.keys(results).length} are set by hand.</p>
        <form className="row" key={season.final_total} onSubmit={(e) => { e.preventDefault(); const v = new FormData(e.target).get("t"); update({ final_total: v === "" ? null : Number(v) }, "Total saved"); }}>
          <label>Championship game total<input name="t" type="number" min="0" max="400" defaultValue={season.final_total ?? ""} placeholder={finalTotal ? `${finalTotal} from ESPN` : "From ESPN"} /></label>
          <button className="btn">Save</button>
          {setByHand > 0 && <button type="button" className="btn" onClick={() => confirm(`Clear ${setByHand} results set by hand and use ESPN's?`) && update({ results: {} }, "Using ESPN results")}>Use ESPN for all</button>}
        </form>
        <Bracket picks={results} showScores onPick={(key, slot) => update({ results: { ...overrides, [key]: slot } }, "Result saved")} />
      </section>
    </>
  );
}
