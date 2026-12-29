import { useCallback, useEffect, useState } from "react";
import { usePool } from "../lib/pool.jsx";
import { passkeyProblem, run, signInMethods, supabase } from "../lib/supabase.js";
import { PasskeyIcon } from "./Icons.jsx";

const added = (iso) => new Date(iso).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });

/** The logged-in person's passkeys. list is null until loaded, or if passkeys aren't available. */
function usePasskeys() {
  const { user, notify } = usePool();
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!(await signInMethods()).passkeys) return;
    try { setList(await run(supabase.auth.passkey.list())); } catch (err) {
      setList(null);
      // This login was ended from somewhere else, so stop looking logged in.
      if (err.name === "AuthSessionMissingError") supabase.auth.signOut({ scope: "local" });
    }
  }, []);
  useEffect(() => { load(); }, [load, user.id]);
  const act = async (action, done) => {
    setBusy(true);
    try {
      await run(action());
      notify(done);
      await load();
    } catch (err) {
      const problem = passkeyProblem(err);
      if (problem) notify(problem, true);
    }
    setBusy(false);
  };
  return {
    list, busy,
    add: () => act(() => supabase.auth.registerPasskey(), "Passkey added"),
    remove: (id) => act(() => supabase.auth.passkey.delete({ passkeyId: id }), "Passkey removed"),
  };
}

/** On the Account page: every passkey, with a way to add and remove them. */
export function PasskeySettings() {
  const { list, busy, add, remove } = usePasskeys();
  if (!list) return null;
  return (
    <section className="passkeys">
      <h2>Passkeys</h2>
      <p className="note">Log in with your face, fingerprint or device PIN. Your password still works too.</p>
      {list.length > 0 && (
        <ul>
          {list.map((p) => {
            const name = p.friendly_name || "Passkey";
            return (
              <li key={p.id}>
                <div><b>{name}</b><small>Added {added(p.created_at)}{p.last_used_at && `, last used ${added(p.last_used_at)}`}</small></div>
                <button type="button" className="link" disabled={busy} aria-label={`Remove ${name}`} onClick={() => confirm(`Remove "${name}"? You won't be able to log in with it anymore.`) && remove(p.id)}>Remove</button>
              </li>
            );
          })}
        </ul>
      )}
      <button type="button" className="btn" disabled={busy} onClick={add}><PasskeyIcon />{list.length ? "Add another passkey" : "Add a passkey"}</button>
    </section>
  );
}

const HIDE = "pm-passkey-offer";
const stopOffering = () => { try { localStorage.setItem(HIDE, "1"); } catch { /* it will be offered again next time */ } };

/** The second step of signing up. The account has to exist before it can have a passkey. */
export function PasskeyStep({ onDone }) {
  const { list, busy, add } = usePasskeys();
  const added = list?.length > 0;
  useEffect(() => { if (added) onDone(); }, [added]);
  return (
    <div className="form-page">
      <h1>Skip the password next time</h1>
      <p className="note">Your account is ready. Add a passkey to log in with your face, fingerprint or device PIN. Your password still works too.</p>
      <div className="providers">
        <button type="button" className="btn btn-main" disabled={busy} onClick={add}><PasskeyIcon />Add a passkey</button>
      </div>
      <div className="form-alt"><button type="button" onClick={() => { stopOffering(); onDone(); }}>Skip for now</button></div>
      <p className="note">You can add one later from your Account page.</p>
    </div>
  );
}

/** On My brackets: a one-time suggestion for people without a passkey. */
export function PasskeyOffer() {
  const { list, busy, add } = usePasskeys();
  const [hidden, setHidden] = useState(() => { try { return !!localStorage.getItem(HIDE); } catch { return false; } });
  if (hidden || !list || list.length) return null;
  const dismiss = () => {
    stopOffering();
    setHidden(true);
  };
  return (
    <section className="offer box">
      <div><h2>Skip the password next time</h2><p>Log in with your face, fingerprint or device PIN.</p></div>
      <button type="button" className="btn" disabled={busy} onClick={add}><PasskeyIcon />Set it up</button>
      <button type="button" className="link" onClick={dismiss}>No thanks</button>
    </section>
  );
}
