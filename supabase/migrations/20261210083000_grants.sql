-- Table privileges for signed-in users (guests included: they use the
-- `authenticated` role too). New Supabase projects don't grant these to new
-- tables automatically. RLS policies still decide which rows each user can
-- touch; these grants only allow the operations those policies cover.
-- `anon` (no session) gets nothing.

grant usage on schema public to authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.signs to authenticated;
grant select, insert, update, delete on public.conversations to authenticated;
grant select, insert, update, delete on public.phrases to authenticated;
grant select, insert, delete on public.utterances to authenticated;
