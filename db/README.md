# Database files for the lifting app

Nothing here runs by itself. Paste each file into Supabase > SQL Editor > New query > Run, in this order:

1. `1_check_live.sql` only looks. It shows the rules and functions that are live today, and accounts whose team tag may be wrong.
2. `2_wln_team_tags.sql` fixes the team tag on accounts that only ever used the WLN lifting link.
3. `push/team_access.sql` from the Cleary-PDP-s repo: coach approval and the read rules for both teams.
4. `3_accounts.sql` adds the new username sign in and keeps people who aren't approved off the team list.
5. Put the new app code live, and check that signing in with a username works.
6. `4_close_old_lookup.sql` turns off the old username lookup. Phones still holding the old app code must sign in with their email until it updates.

Every file is safe to run twice.

## Removing someone's account
In the coach view, "Asked to be removed" lists requests. To delete one person: Supabase > Authentication > Users, open the person and copy the User UID. Run the query at the bottom of `3_accounts.sql` with that UID, then delete the user on the Authentication page.
