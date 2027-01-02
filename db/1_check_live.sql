-- LOOK ONLY. Changes nothing. Run each query on its own (select it, then Run) and save what it shows.

-- A) Every live rule on the lifting table. Look for:
--    a SELECT rule that lets roster, roles or team through without auth.uid() or is_approved()
--    an INSERT, UPDATE or ALL rule that lets someone write a 'roles' row without being a coach
select policyname, permissive, roles, cmd, qual as can_see, with_check as can_write
from pg_policies where schemaname = 'public' and tablename = 'lift_docs' order by cmd, policyname;

-- B) Is the rule check turned on for the table? Should say true.
select relrowsecurity from pg_class where oid = 'public.lift_docs'::regclass;

-- C) The two lifting functions that are not saved in any repo.
select p.proname, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('lift_email_for', 'lift_is_coach');

-- D) Players on the WLN lifting roster whose account is tagged Cleary. 2_wln_team_tags.sql fixes the ones marked true.
--    The ones marked false have used both teams' apps, so pick their team by hand in the pitching app under Accounts.
select u.email, p.full_name, p.team as account_team,
       not exists (select 1 from public.lift_docs d where d.coll = 'data/users/' || u.id and d.id not like 'wln:%')
       and not exists (select 1 from public.player_data pd where pd.user_id = u.id and coalesce(pd.settings->>'pid', '') <> '') as will_be_fixed
from public.lift_docs r join auth.users u on u.id::text = r.id join public.profiles p on p.id = u.id
where r.coll = 'roster' and r.data->>'team' = 'wln' and p.team = 'cu' and p.role = 'player' order by 4 desc, 2;
