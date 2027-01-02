# Database files for the lifting app

Nothing here runs by itself. Paste each file into Supabase > SQL Editor > New query > Run, in this order:

1. Put the new lifting app live. It works with the database as it is today, and from then on WLN sign ups carry their team.
2. `1_check_live.sql` only looks. It shows the rules and functions that are live today, and accounts whose team tag may be wrong.
3. `2_wln_team_tags.sql` fixes the team tag on accounts that only ever used the WLN lifting link. It must run before step 4, or those players lose sight of their own team.
4. `push/team_access.sql` from the Cleary-PDP-s repo (coach approval and the read rules for both teams), then `push/chat_safety.sql` from WLN-Pitching.
5. `3_accounts.sql` adds the new username sign in and keeps people who aren't approved off the team list.
6. Check that signing in with a username works. Then `4_close_old_lookup.sql` turns off the old username lookup. Phones still holding the old app code must sign in with their email until it updates.

Every file is safe to run twice.

## Removing someone's account
In the coach view, "Asked to be removed" lists requests. To delete one person from both apps, follow `push/remove_account.sql` in the Cleary-PDP-s repo.
