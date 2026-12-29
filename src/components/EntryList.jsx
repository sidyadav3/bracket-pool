import { Loading } from "./Icons.jsx";
import { usePool } from "../lib/pool.jsx";

/** Before tip-off: who has entered, with their picks kept secret. */
export default function EntryList({ all = false }) {
  const { entryList } = usePool();
  if (!entryList) return <Loading>Loading brackets</Loading>;
  const rows = entryList.filter((r) => all || r.main !== false);
  if (!rows.length) return <p className="note">Nobody has entered yet. Be the first.</p>;
  return (
    <>
      <ul className="in-list">{rows.map((r) => <li key={r.id}><b>{r.name}{r.player && r.player !== r.name && <small>{r.player}</small>}</b><span>{r.picked >= 63 ? "Ready" : `${r.picked} of 63 picked`}</span></li>)}</ul>
      <p className="note">{all ? "" : "One bracket per person. "}Everyone's picks appear once the first game tips off.</p>
    </>
  );
}
