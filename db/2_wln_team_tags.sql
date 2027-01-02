-- WLN players who signed up through the lifting app were tagged Cleary, because the app never sent a team.
-- Retags only players who are on the WLN lifting roster, never saved anything in Cleary lifting, and never picked a Cleary pitcher profile.
-- Run 1_check_live.sql part D first to see who this changes. Run this before team_access.sql.
update public.profiles p set team = 'wln'
where p.team = 'cu' and p.role = 'player'
  and exists (select 1 from public.lift_docs r where r.coll = 'roster' and r.id = p.id::text and r.data->>'team' = 'wln')
  and not exists (select 1 from public.lift_docs d where d.coll = 'data/users/' || p.id and d.id not like 'wln:%')
  and not exists (select 1 from public.player_data pd where pd.user_id = p.id and coalesce(pd.settings->>'pid', '') <> '')
returning p.full_name, p.team;
