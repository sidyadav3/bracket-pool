/** A big number: scores, points, countdowns. label is read aloud when there's no value or it needs context. */
export default function Num({ value, height = 24, live = false, label }) {
  const empty = value === "" || value == null;
  return (
    <span className={`numeral ${live ? "is-live" : ""}`} style={{ "--size": `${height * 1.2}px` }}>
      {label ? <><span aria-hidden="true">{value}</span><span className="sr">{label}</span></> : empty ? null : value}
    </span>
  );
}
