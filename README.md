# Price Madness

The Price family March Madness pool: brackets, standings and live scores. React and Vite, with Supabase for accounts and data. Hosted on Vercel.

Live site: [pricemadness.org](https://pricemadness.org)

## Scoring

| Round | R64 | R32 | Sweet 16 | Elite 8 | Final Four | Final |
|---|---|---|---|---|---|---|
| Points | 1 | 2 | 4 | 6 | 8 | 10 |

146 points for a perfect bracket. The closest guess at the final's combined score breaks ties. People can enter several brackets, and the one they mark as main counts on the leaderboard.

## First-time setup

1. In Supabase, open SQL Editor and run `supabase/setup.sql`. Run it again whenever it changes. It copies the 2026 pool into the new tables and leaves the old ones in place, read-only.
2. Under Authentication, turn off "Confirm email" on the Email provider, unless you connect an email service (SMTP). Supabase's built-in mailer is only meant for testing. Password reset emails need SMTP too.
3. Under Authentication > URL Configuration, set the Site URL to `https://pricemadness.org`, add `https://pricemadness.org/**` as a redirect URL, and add `http://localhost:5173/**` as a redirect URL.
4. Sign up on the site, then run `supabase/make-admin.sql` with your email address.
5. Optional: turn on the Google or Apple provider in Supabase. Its button appears on the login page by itself.
6. Optional: under Authentication > Passkeys, turn on passkeys with the relying party ID `pricemadness.org` and the origin `https://pricemadness.org`. The passkey buttons then appear by themselves. Changing the ID later stops every saved passkey working. Supabase calls this feature experimental, so keep passwords on.

## Each year

After Selection Sunday, go to Admin, choose which region East meets in the Final Four, load the field from ESPN, check it, and open the pool. Brackets close at the first tip-off. To prepare the year after, run `insert into seasons (year) values (2028);`.

## Live scores

Each visitor's browser reads ESPN's public scoreboard every 30 seconds while games are on, and works out the bracket from who played whom. The feed is unofficial and could change, so an admin can set any result by hand.

## Development

```bash
npm install
npm run dev
npm test
```

The tests replay the real 2026 tournament. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to use a different Supabase project.

## © 2026 Sid Yadav
