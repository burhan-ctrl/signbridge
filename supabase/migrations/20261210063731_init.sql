-- SignBridge initial schema: profiles, signs, conversations, utterances, phrases.
-- Every table has row level security. Anonymous (guest) users are in the
-- `authenticated` role too, so all policies target `authenticated`.

-- ─── Types ───────────────────────────────────────────────────────────────────
create type public.user_role as enum (
  'deaf', 'hard_of_hearing', 'non_speaking', 'hearing', 'interpreter', 'other'
);
create type public.conversation_mode as enum ('live', 'room', 'watch', 'ar');
create type public.utterance_direction as enum ('speech_to_sign', 'sign_to_speech');

-- ─── Profiles ────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  role public.user_role not null default 'other',
  sign_language text not null default 'ASL',
  caption_scale real not null default 1.0 check (caption_scale between 0.75 and 2.5),
  avatar_speed real not null default 1.0 check (avatar_speed between 0.5 and 1.5),
  mirror_avatar boolean not null default false,
  tts_voice text,
  tts_rate real not null default 1.0 check (tts_rate between 0.5 and 2.0),
  high_contrast boolean not null default false,
  created_at timestamptz not null default now()
);

-- ─── Signs: one row per recorded example ─────────────────────────────────────
create table public.signs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  language text not null default 'ASL',
  gloss text not null check (gloss ~ '^[A-Z0-9][A-Z0-9_-]*$'),  -- HELLO, THANK-YOU, FS-A
  english_words text[] not null default '{}',                     -- {hello, hi, hey}
  keyframes jsonb not null,  -- avatar playback: { fps, frames: [{ pose, lh, rh }] }
  features jsonb not null,   -- recognition vector: number[2080]
  duration_ms int not null check (duration_ms between 100 and 10000),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);
create index signs_language_gloss_idx on public.signs (language, gloss);
create index signs_owner_idx on public.signs (owner_id);

-- ─── Conversations and utterances ────────────────────────────────────────────
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mode public.conversation_mode not null,
  title text,
  room_code text,
  created_at timestamptz not null default now()
);
create index conversations_owner_created_idx on public.conversations (owner_id, created_at desc);

create table public.utterances (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  direction public.utterance_direction not null,
  input_text text not null,   -- transcript, or the gloss sequence that was signed
  output_text text,           -- cleaned caption, or the English sentence
  tokens jsonb,               -- sign plan or recognized tokens
  confidence real,
  latency_ms int,
  created_at timestamptz not null default now()
);
create index utterances_owner_created_idx on public.utterances (owner_id, created_at desc);
create index utterances_conversation_idx on public.utterances (conversation_id, created_at);

-- ─── Quick phrases ───────────────────────────────────────────────────────────
create table public.phrases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 200),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index phrases_owner_idx on public.phrases (owner_id, sort_order);

-- ─── Row level security ──────────────────────────────────────────────────────
alter table public.profiles enable row level security;
alter table public.signs enable row level security;
alter table public.conversations enable row level security;
alter table public.utterances enable row level security;
alter table public.phrases enable row level security;

-- profiles: own row only (the row itself is created by the trigger below)
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- signs: everyone signed in can read public signs; owners manage their own
create policy "signs: read public or own" on public.signs
  for select to authenticated using (is_public or owner_id = (select auth.uid()));
create policy "signs: insert own" on public.signs
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "signs: update own" on public.signs
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "signs: delete own" on public.signs
  for delete to authenticated using (owner_id = (select auth.uid()));

-- conversations, phrases: full access to own rows
create policy "conversations: own rows" on public.conversations
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "phrases: own rows" on public.phrases
  for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- utterances: own rows, and only inside a conversation you own
create policy "utterances: read own" on public.utterances
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "utterances: insert own" on public.utterances
  for insert to authenticated with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and c.owner_id = (select auth.uid())
    )
  );
create policy "utterances: delete own" on public.utterances
  for delete to authenticated using (owner_id = (select auth.uid()));

-- ─── New user → profile + default quick phrases ──────────────────────────────
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Guest'
    )
  );

  insert into public.phrases (owner_id, text, sort_order)
  select new.id, p.text, p.sort_order
  from (values
    ('Hello', 1),
    ('Please write it down', 2),
    ('Can you repeat that?', 3),
    ('Thank you', 4),
    ('I am Deaf', 5),
    ('Please speak slower', 6)
  ) as p (text, sort_order);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
