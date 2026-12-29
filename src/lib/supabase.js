import { createClient } from "@supabase/supabase-js";

// The anon key is meant to be public. What it can do is limited by the rules in supabase/setup.sql.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://gpgaxzsfmjlonvvrdvck.supabase.co";
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdwZ2F4enNmbWpsb252dnJkdmNrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM4NDE5MzIsImV4cCI6MjA4OTQxNzkzMn0.Qo_Juz2pV8FS7WL_3pQwJkgNzuJlmbcOKRQUQ7dKvjU";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

/** Which sign-in methods are switched on in the Supabase dashboard. */
export async function enabledProviders() {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
    const { external = {} } = await res.json();
    return ["google", "apple"].filter((p) => external[p]);
  } catch {
    return [];
  }
}

/** Throw on error so callers can use try/catch. */
export async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
