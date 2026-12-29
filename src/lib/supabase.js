import { createClient } from "@supabase/supabase-js";

// The anon key is meant to be public. What it can do is limited by the rules in supabase/setup.sql.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://gpgaxzsfmjlonvvrdvck.supabase.co";
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdwZ2F4enNmbWpsb252dnJkdmNrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM4NDE5MzIsImV4cCI6MjA4OTQxNzkzMn0.Qo_Juz2pV8FS7WL_3pQwJkgNzuJlmbcOKRQUQ7dKvjU";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { experimental: { passkey: true } }, // still a preview in Supabase, so passwords stay as the backup
});

/** Which sign-in methods are switched on in the Supabase dashboard, and work in this browser. */
let methods;
export const signInMethods = () => (methods ||= fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } })
  .then((res) => res.json())
  .then(({ external = {}, passkeys_enabled }) => ({
    providers: ["google", "apple"].filter((p) => external[p]),
    passkeys: !!passkeys_enabled && !!window.PublicKeyCredential,
  }))
  .catch(() => { methods = null; return { providers: [], passkeys: false }; }));

/** What to tell someone when a passkey doesn't work. Null if they closed the prompt themselves. */
export function passkeyProblem(err) {
  if (["NotAllowedError", "AbortError"].includes(err.name) || err.code === "ERROR_CEREMONY_ABORTED") return null;
  if (err.code === "webauthn_credential_not_found") return "That passkey isn't linked to an account here. Log in with your password instead.";
  if (["webauthn_credential_exists", "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED"].includes(err.code)) return "This device already has a passkey for your account.";
  if (err.code === "too_many_passkeys") return "You've reached the limit. Remove a passkey you no longer use first.";
  return "The passkey didn't work. Try again, or use your password.";
}

/** Throw on error so callers can use try/catch. */
export async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
