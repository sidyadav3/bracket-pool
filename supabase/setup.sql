-- Price Madness database setup.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste all of this > Run.
-- Safe to run again. It copies last year's players and results and deletes nothing.

begin;

-- Accounts ------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Player'), 40))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Anyone who already has an account gets a profile too.
insert into public.profiles (id, display_name)
select id, left(coalesce(nullif(split_part(coalesce(email, ''), '@', 1), ''), 'Player'), 40) from auth.users
on conflict (id) do nothing;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false)
$$;

-- Seasons and brackets --------------------------------------------------------

create table if not exists public.seasons (
  year int primary key,
  regions jsonb,                              -- null until the field is announced
  locks_at timestamptz,                       -- brackets close, and become visible to everyone
  results jsonb not null default '{}'::jsonb, -- admin overrides; ESPN fills in the rest
  final_total int                             -- override for the tiebreaker
);

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  season int not null references public.seasons (year),
  user_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 40),
  picks jsonb not null default '{}'::jsonb check (pg_column_size(picks) < 16000),
  tiebreaker int check (tiebreaker between 0 and 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists entries_season_name on public.entries (season, lower(name));
create index if not exists entries_user on public.entries (user_id);

create or replace function public.season_open(y int) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.regions is not null and s.locks_at is not null and now() < s.locks_at
                   from public.seasons s where s.year = y), false)
$$;

create or replace function public.season_locked(y int) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.locks_at is not null and now() >= s.locks_at
                   from public.seasons s where s.year = y), false)
$$;

-- One bracket per person counts on the leaderboard ------------------------------

do $$ begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'entries' and column_name = 'is_main') then
    alter table public.entries add column is_main boolean not null default false;
    -- Brackets with no account behind them all count. Everyone else starts with their oldest.
    update public.entries e set is_main = true
    where e.user_id is null or e.id = (
      select f.id from public.entries f where f.season = e.season and f.user_id = e.user_id
      order by f.created_at, f.id limit 1);
  end if;
end $$;
create unique index if not exists entries_one_main on public.entries (season, user_id)
  where is_main and user_id is not null;

-- The first bracket you make is your main one, whatever the website sends.
create or replace function public.choose_first_main() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.user_id is null then
    new.is_main := true;
  else
    perform pg_advisory_xact_lock(hashtext(new.season::text || new.user_id::text));
    new.is_main := not exists (select 1 from public.entries e
      where e.season = new.season and e.user_id = new.user_id and e.is_main);
  end if;
  return new;
end $$;
drop trigger if exists entries_first_main on public.entries;
create trigger entries_first_main before insert on public.entries
  for each row execute function public.choose_first_main();

-- Deleting your main bracket hands its place to your oldest remaining one.
create or replace function public.replace_main() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.is_main and old.user_id is not null then
    update public.entries set is_main = true where id = (
      select e.id from public.entries e where e.season = old.season and e.user_id = old.user_id
      order by e.created_at, e.id limit 1);
  end if;
  return null;
end $$;
drop trigger if exists entries_replace_main on public.entries;
create trigger entries_replace_main after delete on public.entries
  for each row execute function public.replace_main();

-- Choose which of your brackets counts, until brackets close.
create or replace function public.set_main(entry uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare e public.entries;
begin
  select * into e from public.entries where id = entry;
  if e.id is null or e.user_id is null
     or not (public.is_admin() or (coalesce(e.user_id = auth.uid(), false) and public.season_open(e.season))) then
    raise exception 'This bracket can''t be changed now' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext(e.season::text || e.user_id::text));
  update public.entries set is_main = false where season = e.season and user_id = e.user_id and is_main and id <> e.id;
  update public.entries set is_main = true where id = e.id;
end $$;

-- Whose bracket it is, for brackets with no account behind them. Otherwise it's the account's name.
alter table public.entries add column if not exists player text check (char_length(player) <= 40);

-- Who has entered, without giving away their picks before tip-off.
drop function if exists public.entry_list(int);
create function public.entry_list(y int)
returns table (id uuid, name text, picked int, player text, main boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.name,
         (select count(*)::int from jsonb_each(e.picks) p where p.value <> 'null'::jsonb),
         coalesce(p.display_name, nullif(trim(e.player), ''), e.name), e.is_main
  from public.entries e left join public.profiles p on p.id = e.user_id
  where e.season = y order by e.created_at
$$;

-- Who can do what ---------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.seasons enable row level security;
alter table public.entries enable row level security;

revoke all on public.profiles, public.seasons, public.entries from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated; -- nobody can make themselves an admin
grant select on public.seasons, public.entries to anon, authenticated;
grant insert, update on public.seasons to authenticated;
grant insert, delete on public.entries to authenticated;
grant update (name, picks, tiebreaker, player, updated_at) on public.entries to authenticated;
revoke all on function public.handle_new_user(), public.choose_first_main(), public.replace_main(),
  public.set_main(uuid) from public, anon, authenticated;
grant execute on function public.set_main(uuid) to authenticated;
grant execute on function public.is_admin(), public.season_open(int), public.season_locked(int),
  public.entry_list(int) to anon, authenticated;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "rename self" on public.profiles;
create policy "rename self" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "read seasons" on public.seasons;
create policy "read seasons" on public.seasons for select using (true);
drop policy if exists "admins add seasons" on public.seasons;
create policy "admins add seasons" on public.seasons for insert with check (public.is_admin());
drop policy if exists "admins change seasons" on public.seasons;
create policy "admins change seasons" on public.seasons for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "read brackets" on public.entries;
create policy "read brackets" on public.entries for select
  using (public.season_locked(season) or user_id = auth.uid() or public.is_admin());
drop policy if exists "enter a bracket" on public.entries;
create policy "enter a bracket" on public.entries for insert
  with check ((user_id = auth.uid() and public.season_open(season)) or public.is_admin());
drop policy if exists "change own bracket" on public.entries;
create policy "change own bracket" on public.entries for update
  using ((user_id = auth.uid() and public.season_open(season)) or public.is_admin())
  with check ((user_id = auth.uid() and public.season_open(season)) or public.is_admin());
drop policy if exists "delete own bracket" on public.entries;
create policy "delete own bracket" on public.entries for delete
  using ((user_id = auth.uid() and public.season_open(season)) or public.is_admin());

-- Last year ------------------------------------------------------------------------

insert into public.seasons (year, regions, locks_at, results)
select 2026, '[{"key":"east","name":"East","teams":[{"seed":1,"name":"Duke","abbr":"DUKE","ids":["150"],"color":"#00539b","alt":"#ffffff"},{"seed":16,"name":"Siena","abbr":"SIE","ids":["2561"],"color":"#037961","alt":"#eea60f"},{"seed":8,"name":"Ohio State","abbr":"OSU","ids":["194"],"color":"#ba0c2f","alt":"#a8adb4"},{"seed":9,"name":"TCU","abbr":"TCU","ids":["2628"],"color":"#4d1979","alt":"#ffffff"},{"seed":5,"name":"St. John''s","abbr":"SJU","ids":["2599"],"color":"#d10000","alt":"#101010"},{"seed":12,"name":"N. Iowa","abbr":"UNI","ids":["2460"],"color":"#473282","alt":"#ffffff"},{"seed":4,"name":"Kansas","abbr":"KU","ids":["2305"],"color":"#0051ba","alt":"#e8000d"},{"seed":13,"name":"Cal Baptist","abbr":"CBU","ids":["2856"],"color":"#000080","alt":"#ffffff"},{"seed":6,"name":"Louisville","abbr":"LOU","ids":["97"],"color":"#c9001f","alt":"#ffffff"},{"seed":11,"name":"S. Florida","abbr":"USF","ids":["58"],"color":"#006747","alt":"#cfc493"},{"seed":3,"name":"Michigan St","abbr":"MSU","ids":["127"],"color":"#173f35","alt":"#ffffff"},{"seed":14,"name":"N. Dakota St","abbr":"NDSU","ids":["2449"],"color":"#01402A","alt":"#ffffff"},{"seed":7,"name":"UCLA","abbr":"UCLA","ids":["26"],"color":"#2774ae","alt":"#f2a900"},{"seed":10,"name":"UCF","abbr":"UCF","ids":["2116"],"color":"#000000","alt":"#b4a169"},{"seed":2,"name":"UConn","abbr":"CONN","ids":["41"],"color":"#0c2340","alt":"#a2aaad"},{"seed":15,"name":"Furman","abbr":"FUR","ids":["231"],"color":"#582c83","alt":"#ffffff"}]},{"key":"south","name":"South","teams":[{"seed":1,"name":"Florida","abbr":"FLA","ids":["57"],"color":"#0021a5","alt":"#fa4616"},{"seed":16,"name":"Prairie View","abbr":"PV","ids":["2504"],"color":"#582c83","alt":"#eaaa00"},{"seed":8,"name":"Clemson","abbr":"CLEM","ids":["228"],"color":"#f56600","alt":"#ffffff"},{"seed":9,"name":"Iowa","abbr":"IOWA","ids":["2294"],"color":"#231f20","alt":"#fcd116"},{"seed":5,"name":"Vanderbilt","abbr":"VAN","ids":["238"],"color":"#000000","alt":"#cfae70"},{"seed":12,"name":"McNeese St","abbr":"MCN","ids":["2377"],"color":"#00529C","alt":"#ffd204"},{"seed":4,"name":"Nebraska","abbr":"NEB","ids":["158"],"color":"#e31937","alt":"#ffffff"},{"seed":13,"name":"Troy","abbr":"TROY","ids":["2653"],"color":"#862633","alt":"#b1b1b1"},{"seed":6,"name":"UNC","abbr":"UNC","ids":["153"],"color":"#7bafd4","alt":"#13294b"},{"seed":11,"name":"VCU","abbr":"VCU","ids":["2670"],"color":"#ffaf00","alt":"#000000"},{"seed":3,"name":"Illinois","abbr":"ILL","ids":["356"],"color":"#ff5f05","alt":"#13294b"},{"seed":14,"name":"Penn","abbr":"PENN","ids":["219"],"color":"#082A74","alt":"#a6163d"},{"seed":7,"name":"St. Mary''s","abbr":"SMC","ids":["2608"],"color":"#d80024","alt":"#003057"},{"seed":10,"name":"Texas A&M","abbr":"TA&M","ids":["245"],"color":"#500000","alt":"#ffffff"},{"seed":2,"name":"Houston","abbr":"HOU","ids":["248"],"color":"#c8102e","alt":"#ffffff"},{"seed":15,"name":"Idaho","abbr":"IDHO","ids":["70"],"color":"#000000","alt":"#8c6e4a"}]},{"key":"west","name":"West","teams":[{"seed":1,"name":"Arizona","abbr":"ARIZ","ids":["12"],"color":"#cc0033","alt":"#003366"},{"seed":16,"name":"Long Island","abbr":"LIU","ids":["112358"],"color":"#50c9f7","alt":"#ffbf00"},{"seed":8,"name":"Villanova","abbr":"VILL","ids":["222"],"color":"#00205b","alt":"#13b5ea"},{"seed":9,"name":"Utah State","abbr":"USU","ids":["328"],"color":"#0f2439","alt":"#ffffff"},{"seed":5,"name":"Wisconsin","abbr":"WIS","ids":["275"],"color":"#a00000","alt":"#ffffff"},{"seed":12,"name":"High Point","abbr":"HPU","ids":["2272"],"color":"#330072","alt":"#ffffff"},{"seed":4,"name":"Arkansas","abbr":"ARK","ids":["8"],"color":"#a32136","alt":"#ffffff"},{"seed":13,"name":"Hawaii","abbr":"HAW","ids":["62"],"color":"#005737","alt":"#000000"},{"seed":6,"name":"BYU","abbr":"BYU","ids":["252"],"color":"#0047ba","alt":"#002e5d"},{"seed":11,"name":"Texas","abbr":"TEX","ids":["251"],"color":"#af5c37","alt":"#ffffff"},{"seed":3,"name":"Gonzaga","abbr":"GONZ","ids":["2250"],"color":"#041e42","alt":"#c8102e"},{"seed":14,"name":"Kennesaw St","abbr":"KENN","ids":["338"],"color":"#fdbb30","alt":"#0b1315"},{"seed":7,"name":"Miami (FL)","abbr":"MIA","ids":["2390"],"color":"#f47423","alt":"#035131"},{"seed":10,"name":"Missouri","abbr":"MIZ","ids":["142"],"color":"#f1b82d","alt":"#000000"},{"seed":2,"name":"Purdue","abbr":"PUR","ids":["2509"],"color":"#ceb888","alt":"#000000"},{"seed":15,"name":"Queens (NC)","abbr":"QUC","ids":["2511"],"color":"#192C66","alt":"#857040"}]},{"key":"midwest","name":"Midwest","teams":[{"seed":1,"name":"Michigan","abbr":"MICH","ids":["130"],"color":"#00274c","alt":"#ffcb05"},{"seed":16,"name":"Howard","abbr":"HOW","ids":["47"],"color":"#003a63","alt":"#e51937"},{"seed":8,"name":"Georgia","abbr":"UGA","ids":["61"],"color":"#ba0c2f","alt":"#2c2a29"},{"seed":9,"name":"St. Louis","abbr":"SLU","ids":["139"],"color":"#00539C","alt":"#ebebeb"},{"seed":5,"name":"Texas Tech","abbr":"TTU","ids":["2641"],"color":"#da291c","alt":"#000000"},{"seed":12,"name":"Akron","abbr":"AKR","ids":["2006"],"color":"#041e42","alt":"#c5b783"},{"seed":4,"name":"Alabama","abbr":"ALA","ids":["333"],"color":"#9e1b32","alt":"#ffffff"},{"seed":13,"name":"Hofstra","abbr":"HOF","ids":["2275"],"color":"#003594","alt":"#ffc72c"},{"seed":6,"name":"Tennessee","abbr":"TENN","ids":["2633"],"color":"#ff8200","alt":"#ffffff"},{"seed":11,"name":"Miami (OH)","abbr":"M-OH","ids":["193"],"color":"#c41230","alt":"#ffffff"},{"seed":3,"name":"Virginia","abbr":"UVA","ids":["258"],"color":"#232d4b","alt":"#f84c1e"},{"seed":14,"name":"Wright St","abbr":"WRST","ids":["2750"],"color":"#cba052","alt":"#cba052"},{"seed":7,"name":"Kentucky","abbr":"UK","ids":["96"],"color":"#0033a0","alt":"#ffffff"},{"seed":10,"name":"Santa Clara","abbr":"SCU","ids":["2541"],"color":"#690b0b","alt":"#101010"},{"seed":2,"name":"Iowa State","abbr":"ISU","ids":["66"],"color":"#ae192d","alt":"#ffc72a"},{"seed":15,"name":"Tenn. State","abbr":"TNST","ids":["2634"],"color":"#171796","alt":"#f0f0f0"}]}]'::jsonb, '2026-03-19T16:15:00Z',
       coalesce((select data from public.results where id = 'current'), '{}'::jsonb)
on conflict (year) do nothing;

insert into public.entries (season, name, picks, tiebreaker, created_at)
select 2026, left(trim(p.name), 40), p.bracket - 'tiebreaker',
       (p.bracket ->> 'tiebreaker')::int, p.created_at
from public.players p
on conflict do nothing;

-- Last year people put their own name first, as in "Mer- vibes".
update public.entries set player = trim(split_part(name, '-', 1))
where season = 2026 and user_id is null and player is null;

-- The old tables stay as a backup but can no longer be changed from the website.
revoke insert, update, delete, truncate on public.players, public.results from anon, authenticated;

-- This year; the field arrives on Selection Sunday.
insert into public.seasons (year) values (2027) on conflict (year) do nothing;

-- Live updates -----------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['seasons', 'entries'] loop
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (select 1 from pg_publication_tables
                       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

commit;
