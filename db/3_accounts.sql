-- Lifting app accounts. Run after push/team_access.sql (Cleary-PDP-s), which makes is_approved().
do $$ begin
  if to_regprocedure('public.is_approved()') is null then raise exception 'Run push/team_access.sql from Cleary-PDP-s first'; end if;
  if to_regprocedure('public.lift_email_for(text)') is null then raise exception 'lift_email_for(text) is missing. Stop and check 1_check_live.sql part C'; end if;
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

create or replace function public.lift_sign_in(uname text, pw text) returns jsonb
language plpgsql volatile security definer set search_path = public, extensions as $$
#variable_conflict use_variable
declare k text := lower(left(btrim(coalesce(uname, '')), 64)); t public.lift_sign_in_tries; em text; h text; good boolean;
begin
  if k = '' or coalesce(pw, '') = '' then return null; end if;
  perform pg_advisory_xact_lock(hashtext('lift_sign_in'), hashtext(k)); -- tries on one name wait in line
  delete from public.lift_sign_in_tries x where x.since < now() - interval '15 minutes';
  select * into t from public.lift_sign_in_tries x where x.uname = k;
  if t.n >= 5 then return jsonb_build_object('wait', 15); end if;
  em := public.lift_email_for(btrim(uname))::text;
  select u.encrypted_password into h from auth.users u where lower(u.email) = lower(em) limit 1;
  -- no such name: do the same work anyway, so the time it takes gives nothing away
  if coalesce(h, '') = '' then perform crypt(pw, gen_salt('bf', 10)); good := false;
  else good := crypt(pw, h) = h; end if;
  if good then delete from public.lift_sign_in_tries x where x.uname = k; return jsonb_build_object('email', em); end if;
  insert into public.lift_sign_in_tries as x values (k, 1, now()) on conflict on constraint lift_sign_in_tries_pkey do update set n = x.n + 1, since = now();
  return null;
end $$;

-- 3) Create account only needs to know if a name is used: yes or no.
create or replace function public.lift_username_taken(uname text) returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(public.lift_email_for(btrim(uname))::text, '') <> '' $$;

revoke all on function public.lift_sign_in(text, text) from public;
revoke all on function public.lift_username_taken(text) from public;
grant execute on function public.lift_sign_in(text, text) to anon, authenticated;
grant execute on function public.lift_username_taken(text) to anon, authenticated;
notify pgrst, 'reload schema';
select 'lifting accounts ready' as done;

-- TO DELETE ONE PERSON'S LIFTING DATA (can't be undone). Put their User UID in both places, take off the dashes, run only these lines:
-- delete from public.lift_docs where coll = 'data/users/' || 'PASTE-UID-HERE'
--    or (coll in ('roster', 'summary', 'roles') and id = 'PASTE-UID-HERE');
