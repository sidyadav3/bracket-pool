import { useEffect, useState } from "react";
import { usePool } from "../lib/pool.jsx";
import { run, supabase } from "../lib/supabase.js";

/** Before tip-off: who has entered, with their picks kept secret. */
export default function EntryList() {
  const { season, entries } = usePool();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    run(supabase.rpc("entry_list", { y: season.year })).then(setRows).catch(() => setRows([]));
  }, [season.year, entries]);
  if (!rows) return <p className="note">Loading brackets</p>;
  if (!rows.length) return <p className="note">Nobody has entered yet. Be the first.</p>;
  return (
    <>
      <ul className="in-list">{rows.map((r) => <li key={r.id}><b>{r.name}</b><span>{r.picked >= 63 ? "Ready" : `${r.picked} of 63 picked`}</span></li>)}</ul>
      <p className="note">Everyone's picks appear once the first game tips off.</p>
    </>
  );
}
