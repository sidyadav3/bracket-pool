import { PasskeyIcon, ProviderLogo } from "../components/Icons.jsx";
import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { usePool } from "../lib/pool.jsx";
import { PasskeySettings, PasskeyStep } from "../components/Passkeys.jsx";
import { passkeyProblem, run, signInMethods, supabase } from "../lib/supabase.js";

export function Login() {
  const { user, setupNeeded } = usePool();
  const { state } = useLocation();
  const back = state?.from || "/my";
  const [mode, setMode] = useState(state?.mode || "in"); // in | up | forgot
  const [{ providers, passkeys }, setMethods] = useState({ providers: [], passkeys: false });
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [joining, setJoining] = useState(false); // signing up, with a passkey step to follow
  useEffect(() => { signInMethods().then(setMethods); }, []);
  if (user && joining) return <PasskeyStep onDone={() => setJoining(false)} />;
  if (user) return <Navigate to={back} replace />;
  if (setupNeeded) return <div className="page-head"><h1>Accounts open soon</h1><p>The pool's database hasn't been updated for logins yet. Last year's results are all still here to look through.</p></div>;

  const submit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    setBusy(true);
    setMsg(null);
    try {
      if (mode === "in") await run(supabase.auth.signInWithPassword({ email: f.email, password: f.password }));
      if (mode === "up") {
        setJoining(passkeys); // before the call, because being logged in would leave this page
        const data = await run(supabase.auth.signUp({ email: f.email, password: f.password, options: { data: { display_name: f.name.trim() }, emailRedirectTo: `${location.origin}/my` } }));
        if (!data.session) {
          setJoining(false);
          setMsg({ text: "Check your email for a link to finish signing up." });
        }
      }
      if (mode === "forgot") {
        await run(supabase.auth.resetPasswordForEmail(f.email, { redirectTo: `${location.origin}/account` }));
        setMsg({ text: "If that address has an account, a reset link is on its way." });
      }
    } catch (err) {
      setJoining(false);
      setMsg({ bad: true, text: err.code === "invalid_credentials" ? "That email and password don't match an account." : err.message });
    }
    setBusy(false);
  };
  const withPasskey = async () => {
    setBusy(true);
    setMsg(null);
    try { await run(supabase.auth.signInWithPasskey()); } catch (err) {
      const text = passkeyProblem(err);
      if (text) setMsg({ bad: true, text });
    }
    setBusy(false);
  };
  const canPasskey = passkeys && mode === "in"; // a new account has to exist before it can have one
  const title = { in: "Log in", up: "Sign up", forgot: "Reset your password" }[mode];
  return (
    <div className="form-page">
      <h1>{title}</h1>
      {mode !== "forgot" && (canPasskey || providers.length > 0) && (
        <div className="providers">
          {canPasskey && <button type="button" className="btn" disabled={busy} onClick={withPasskey}><PasskeyIcon />Log in with a passkey</button>}
          {providers.map((p) => <button key={p} type="button" className="btn" onClick={() => supabase.auth.signInWithOAuth({ provider: p, options: { redirectTo: `${location.origin}/my` } })}><ProviderLogo name={p} />Continue with {p === "google" ? "Google" : "Apple"}</button>)}
          <p>or use your email</p>
        </div>
      )}
      <form onSubmit={submit} key={mode}>
        {mode === "up" && <label>Your name<input name="name" required maxLength={40} autoComplete="name" /></label>}
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        {mode !== "forgot" && <label>Password<input name="password" type="password" required minLength={mode === "up" ? 8 : undefined} autoComplete={mode === "up" ? "new-password" : "current-password"} />{mode === "up" && <small>At least 8 characters</small>}</label>}
        {msg && <p className={`form-msg ${msg.bad ? "bad" : ""}`} role="alert">{msg.text}</p>}
        <button className="btn btn-main" disabled={busy}>{mode === "forgot" ? "Email me a link" : title}</button>
      </form>
      <div className="form-alt">
        {mode !== "in" && <button type="button" onClick={() => { setMode("in"); setMsg(null); }}>I already have an account</button>}
        {mode !== "up" && <button type="button" onClick={() => { setMode("up"); setMsg(null); }}>Sign up</button>}
        {mode === "in" && <button type="button" onClick={() => { setMode("forgot"); setMsg(null); }}>Forgot password</button>}
      </div>
    </div>
  );
}

export function Account() {
  const { user, profile, loadProfile, notify } = usePool();
  const go = useNavigate();
  const save = async (e, action, done) => {
    e.preventDefault();
    const form = e.target;
    try {
      await action(Object.fromEntries(new FormData(form)));
      notify(done);
      return form;
    } catch (err) { notify(err.message, true); }
  };
  return (
    <div className="form-page">
      <h1>Account</h1>
      <p className="note">Logged in as {user.email}</p>
      <form key={profile?.display_name} onSubmit={(e) => save(e, async (f) => { await run(supabase.from("profiles").update({ display_name: f.name.trim() }).eq("id", user.id)); await loadProfile(); }, "Name saved")}>
        <label>Your name<input name="name" required maxLength={40} defaultValue={profile?.display_name} /></label>
        <button className="btn">Save name</button>
      </form>
      <form onSubmit={(e) => save(e, (f) => run(supabase.auth.updateUser({ password: f.password })), "Password changed").then((f) => f?.reset())}>
        <label>New password<input name="password" type="password" required minLength={8} autoComplete="new-password" /><small>At least 8 characters</small></label>
        <button className="btn">Change password</button>
      </form>
      <PasskeySettings />
      <button type="button" className="btn btn-red" onClick={async () => { await supabase.auth.signOut({ scope: "local" }); go("/"); /* this device only */ }}>Log out</button>
    </div>
  );
}
