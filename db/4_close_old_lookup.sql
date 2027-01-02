-- Run last, once the new app code is live and username sign in works. Turns off the old username lookup for the app.
-- To undo: grant execute on function public.lift_email_for(text) to anon, authenticated;
revoke all on function public.lift_email_for(text) from public, anon, authenticated;
notify pgrst, 'reload schema';
select 'old lookup closed' as done;
