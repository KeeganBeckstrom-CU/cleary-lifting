-- Lifting app accounts. Run after push/team_access.sql (Cleary-PDP-s), which makes is_approved().
do $$ begin
  if to_regprocedure('public.is_approved()') is null then raise exception 'Run push/team_access.sql from Cleary-PDP-s first'; end if;
end $$;
create extension if not exists pgcrypto with schema extensions;

-- 1) People who aren't approved can save their own lifts but can't put themselves on the team list.
--    Restrictive: this only adds a limit on top of the write rules already there.
drop policy if exists "lift roster add approved" on public.lift_docs;
create policy "lift roster add approved" on public.lift_docs as restrictive for insert
  with check (coll <> 'roster' or public.is_approved());
drop policy if exists "lift roster edit approved" on public.lift_docs;
create policy "lift roster edit approved" on public.lift_docs as restrictive for update
  using (coll <> 'roster' or public.is_approved()) with check (coll <> 'roster' or public.is_approved());

-- 2) Username sign in. The name and password are checked together here.
--    The answer is the same for a wrong name and a wrong password. 5 wrong tries on a name means a 15 minute wait.
create table if not exists public.lift_sign_in_tries (uname text primary key, n int not null, since timestamptz not null);
alter table public.lift_sign_in_tries enable row level security;
revoke all on public.lift_sign_in_tries from anon, authenticated;

-- Accounts that go by a username: from the team list, or from sign up for people still waiting (they aren't on the team list yet).
create or replace function public.lift_accounts_named(k text) returns setof uuid
language sql stable security definer set search_path = public as $$
  select u.id from auth.users u where lower(u.raw_user_meta_data->>'username') = lower(btrim(k))
    or exists (select 1 from public.lift_docs d where d.coll = 'roster' and d.id = u.id::text and lower(d.data->>'u') = lower(btrim(k)))
  order by u.created_at limit 10 $$;
revoke all on function public.lift_accounts_named(text) from public, anon, authenticated;

create or replace function public.lift_sign_in(uname text, pw text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
#variable_conflict use_variable
declare k text := lower(left(btrim(coalesce(uname, '')), 64)); t public.lift_sign_in_tries; em text; h text; good boolean := false; seen boolean := false;
begin
  if k = '' or coalesce(pw, '') = '' then return null; end if;
  perform pg_advisory_xact_lock(hashtext('lift_sign_in'), hashtext(k)); -- tries on one name wait in line
  delete from public.lift_sign_in_tries x where x.since < now() - interval '15 minutes';
  select * into t from public.lift_sign_in_tries x where x.uname = k;
  if t.n >= 5 then return jsonb_build_object('wait', 15); end if;
  -- two people could use the same name, so the password decides which account it is
  for em, h in select u.email::text, u.encrypted_password from public.lift_accounts_named(k) n(id) join auth.users u on u.id = n.id order by u.created_at loop
    continue when coalesce(h, '') = '';
    seen := true; if crypt(pw, h) = h then good := true; exit; end if;
  end loop;
  -- no such name: do the same work anyway, so the time it takes gives nothing away
  if not seen then perform crypt(pw, gen_salt('bf', 10)); end if;
  if good then delete from public.lift_sign_in_tries x where x.uname = k; return jsonb_build_object('email', em); end if;
  insert into public.lift_sign_in_tries as x values (k, 1, now()) on conflict on constraint lift_sign_in_tries_pkey do update set n = x.n + 1, since = now();
  return null;
end $$;

-- 3) Create account only needs to know if a name is used: yes or no.
create or replace function public.lift_username_taken(uname text) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.lift_accounts_named(uname)) $$;

revoke all on function public.lift_sign_in(text, text) from public;
revoke all on function public.lift_username_taken(text) from public;
grant execute on function public.lift_sign_in(text, text) to anon, authenticated;
grant execute on function public.lift_username_taken(text) to anon, authenticated;
notify pgrst, 'reload schema';
select 'lifting accounts ready' as done;
