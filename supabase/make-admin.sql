-- Run after you have created your own account on the site.
-- Replace the address with the one you signed up with.

update public.profiles set is_admin = true
where id = (select id from auth.users where lower(email) = lower('you@example.com'));
