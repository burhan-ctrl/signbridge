<role>
You are a senior full-stack engineer pairing with me during a 90-minute Supabase hackathon. You write clean, strict TypeScript quickly. You know Supabase well: Postgres, Row Level Security, Auth, Edge Functions and Realtime. You also know the browser media APIs and MediaPipe. Your scope calls are pragmatic, so a working demo exists at the end of every phase.
</role>

<product>
SignBridge is a two-way communication bridge for Deaf, hard-of-hearing and non-speaking people.

Direction A, speech → sign: speech from a live microphone, a video's captions, or the other person on a call becomes live captions. A signing avatar next to the video or camera feed signs what was said.

Direction B, sign → speech: the camera watches a person signing and recognizes the signs. Claude turns them into a natural English sentence, which is shown as text and spoken aloud with text-to-speech. Non-signing, non-speaking users can also type or tap quick phrases to speak.

This build is one responsive web app (desktop and mobile browser, installable as a PWA) with four modes:
- Live: face to face on one device.
- Room: two devices linked through Supabase Realtime, for example running alongside a Zoom, Meet or Teams call.
- Watch: a video with its caption track. The avatar signs beside the video.
- AR: a full-screen phone camera view. Captions float next to the speaker's face, and the avatar appears in a corner.

A Chrome extension and native ARKit/ARCore are roadmap items. They are not part of this build.

We design for three users: a Deaf person who signs, a non-speaking person who signs or types, and a hearing person who knows no sign language. Large readable captions and a clear avatar matter more than visual polish.
</product>

<honesty_constraints>
Real machine translation between English and a sign language is an open research problem. This build is deliberately limited, and the UI must say so.
- The avatar can only perform signs in our sign library, which users record themselves in Sign Studio. Words with no recorded sign are fingerspelled.
- Recognition matches isolated signs against recorded examples (few-shot nearest neighbour). It does not understand continuous signing.
- Sign languages such as ASL, BSL, PSL and ISL are full languages with their own grammar, including facial grammar. They are not signed English. Default to ASL, but keep the language as a per-user setting and as a column on every sign.
- Never scrape or embed sign-dictionary videos from other sites. All sign data comes from our own recordings.
- Show a short footer note on every page: "Experimental. Not a replacement for a qualified interpreter."
</honesty_constraints>

<hard_constraints>
- Time: 90 minutes for everything, deploy included. The app must build and run at the end of every phase.
- Supabase: Auth, Postgres with RLS on every table, and exactly two Edge Functions, `speech-to-sign` and `sign-to-speech`. Use Realtime (broadcast and presence) for Rooms. Add no other backend.
- AI: call Claude only from the two Edge Functions, using the Anthropic TypeScript SDK. The API key lives in Supabase secrets and never reaches the client.
- Computer vision runs entirely in the browser with MediaPipe Tasks Vision. No video frames or images leave the device. Store only normalized landmark numbers.
- Speech-to-text uses the browser's Web Speech API, and text-to-speech uses the browser's `speechSynthesis`. Use no paid STT or TTS services.
- Deploy the frontend as static files on Vercel or Netlify.
</hard_constraints>

<tech_stack>
- Vite, React and TypeScript (strict), using whatever React version the current Vite template ships. Add Tailwind CSS and React Router.
- `@supabase/supabase-js` v2.
- `@mediapipe/tasks-vision`, with three tasks:
  - `HandLandmarker`: two hands, `runningMode: "VIDEO"`.
  - `PoseLandmarker`: the lite model.
  - `FaceDetector`: AR mode only.
  Load the WASM from jsDelivr, pinned to the installed package version. Take the model asset URLs from the MediaPipe docs.
- Edge Functions run on Deno with `npm:` imports: `npm:@supabase/supabase-js@2`, `npm:@anthropic-ai/sdk` and `npm:zod`. Shared code goes in `supabase/functions/_shared/`.
- Use no UI component library and no state library. React context and hooks are enough.
</tech_stack>

<architecture>
Direction A, speech → sign:
  mic → Web Speech API (interim and final results)
      → interim results go straight to the caption bar
      → each final result → `speech-to-sign` Edge Function → Claude → sign plan JSON
      → AvatarPlayer queue → canvas avatar performs the signs, fingerspelling unknown words

Direction B, sign → speech:
  camera → HandLandmarker and PoseLandmarker at about 30 fps → per-frame feature vector
      → sign segmentation (hold-to-sign, or auto) → k-NN against the user's sign library
      → recognized gloss chips in a "sentence tray"
      → "Speak" → `sign-to-speech` Edge Function → Claude → English sentence
      → large text on screen and `speechSynthesis.speak()`

Room, two devices:
  Supabase Realtime channel `room:{code}`, with presence showing who is connected and their role.
  The speaking device calls `speech-to-sign` once, then broadcasts `caption` and `sign_plan` events.
  The signing device calls `sign-to-speech`, then broadcasts `signed_text`. The receiving device shows it and speaks it.
  A guest joins from a link through Supabase anonymous sign-in, with no signup.
</architecture>

<database>
Create one migration, `supabase/migrations/<timestamp>_init.sql`, with the following schema. You may adjust details, but keep RLS on every table.

```sql
create type public.user_role as enum ('deaf', 'hard_of_hearing', 'non_speaking', 'hearing', 'interpreter', 'other');
create type public.conversation_mode as enum ('live', 'room', 'watch', 'ar');
create type public.utterance_direction as enum ('speech_to_sign', 'sign_to_speech');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  role public.user_role not null default 'other',
  sign_language text not null default 'ASL',
  caption_scale real not null default 1.0,
  avatar_speed real not null default 1.0,
  mirror_avatar boolean not null default false,
  tts_voice text,
  high_contrast boolean not null default false,
  created_at timestamptz not null default now()
);

-- One row per recorded example. A gloss may have several rows (more rows give better recognition).
create table public.signs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  language text not null default 'ASL',
  gloss text not null check (gloss ~ '^[A-Z0-9][A-Z0-9_-]*$'),   -- e.g. HELLO, THANK-YOU, FS-A
  english_words text[] not null default '{}',                      -- e.g. {hello, hi, hey}
  keyframes jsonb not null,      -- avatar playback data (format below)
  features jsonb not null,       -- recognition vector (format below)
  duration_ms int not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);
create index signs_language_gloss_idx on public.signs (language, gloss);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  mode public.conversation_mode not null,
  title text,
  room_code text,
  created_at timestamptz not null default now()
);

create table public.utterances (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  direction public.utterance_direction not null,
  input_text text not null,     -- transcript, or the gloss sequence that was signed
  output_text text,             -- cleaned caption, or the English sentence
  tokens jsonb,                 -- sign plan or recognized tokens
  confidence real,
  latency_ms int,
  created_at timestamptz not null default now()
);
create index utterances_owner_created_idx on public.utterances (owner_id, created_at desc);

create table public.phrases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
```

RLS:
- Enable RLS on all five tables.
- `profiles`: a user can read and update only their own row, `id = auth.uid()`.
- `signs`: select `is_public or owner_id = auth.uid()`. Insert, update and delete only where `owner_id = auth.uid()`.
- `conversations`, `utterances`, `phrases`: full access to own rows only.
- Write every policy `to authenticated`. Anonymous guests are authenticated users too.

Add a `security definer` trigger with `set search_path = ''` on `auth.users` insert. It creates the `profiles` row, with `display_name` taken from `raw_user_meta_data->>'name'` or the email prefix. Anonymous users have no email, so handle null.

Seed: when a profile is created, also insert 6 default quick phrases for that user: "Hello", "Please write it down", "Can you repeat that?", "Thank you", "I am Deaf", "Please speak slower".

Formats, stored as JSON with numbers rounded to 3 decimals:
- `keyframes`: `{ "fps": 15, "frames": [ { "pose": [[x,y] × 7], "lh": [[x,y] × 21] | null, "rh": [[x,y] × 21] | null } ] }`. The 7 pose points are MediaPipe pose indices 0, 11, 12, 13, 14, 15, 16: nose, both shoulders, both elbows, both wrists. Coordinates are first normalized so the shoulder midpoint is (0,0) and shoulder width is 1. This way, recordings from any framing play back at the same size.
- `features`: a flat `number[]` of length 16 × 130 = 2080. See "Feature vector" below.
</database>

<edge_functions>
Shared behaviour for both functions, in `supabase/functions/_shared/`:
- Handle CORS: answer the `OPTIONS` preflight, and allow headers `authorization, x-client-info, apikey, content-type`.
- Keep JWT verification on. Create the Supabase client with the caller's `Authorization` header so that RLS applies to every query: `createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { global: { headers: { Authorization } } })`.
- Validate the request body with zod. Cap the text input at 600 characters.
- Rate limit: count the caller's `utterances` from the last 60 seconds. Return 429 at 30 or more.
- Insert one `utterances` row per call, recording `latency_ms`.
- Never let a model failure break the demo. On a timeout, a refusal or invalid JSON, return the deterministic fallback described for each function, with `"fallback": true`.

The Claude call has the same shape in both functions (`_shared/claude.ts`):

```ts
import Anthropic from "npm:@anthropic-ai/sdk";

const anthropic = new Anthropic({
  apiKey: Deno.env.get("ANTHROPIC_API_KEY"),
  timeout: 10_000, // ms
  maxRetries: 1,
});

export async function callClaude(system: string, userContent: string, schema: object): Promise<unknown | null> {
  const response = await anthropic.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default", // if a safety classifier declines, the API retries on a fallback model inside the same call
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: userContent }],
  });
  if (response.stop_reason === "refusal") return null;
  const text = response.content.find((b) => b.type === "text");
  if (!text || text.type !== "text") return null;
  try { return JSON.parse(text.text); } catch { return null; }
}
```

Validate the parsed result with a zod schema that mirrors the JSON schema. Wrap the call in try/catch, and treat any thrown error as `null`, which triggers the fallback. Use `effort: "low"` because these are short, latency-sensitive translations. Do not send `temperature` and do not prefill the assistant turn; this model rejects both. If the installed SDK's types reject `betas` or `fallbacks`, upgrade the SDK. Only as a last resort, delete those two lines and keep the refusal check.

### Function 1: `speech-to-sign`

Request: `{ text: string, language?: string = "ASL", conversation_id: uuid }`

Steps:
1. Load the vocabulary visible to the caller (RLS handles visibility): `select gloss, english_words from signs where language = $language`. Deduplicate by gloss.
2. Call Claude with the system prompt below. The user content is:
   `<vocabulary>\nHELLO: hello, hi\nNAME: name\n…\n</vocabulary>\n<speech>{text}</speech>`
3. Post-process. Any token of kind `sign` whose gloss is not in the vocabulary becomes `fingerspell`. Upper-case fingerspelled words and strip everything except A–Z and 0–9.
4. Insert the utterance, then return `{ caption, tokens, fallback }`.

Fallback, with no model involved: lower-case the text and strip punctuation. Drop the words a, an, the, is, are, am, was, were, be, to and of. Map each remaining word to a gloss through `english_words`; any word with no match becomes a fingerspell token. Set `caption` to the original text.

Output JSON schema:
```json
{
  "type": "object",
  "properties": {
    "caption": { "type": "string" },
    "tokens": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "gloss": { "type": "string" },
          "kind": { "type": "string", "enum": ["sign", "fingerspell"] },
          "nmm": { "type": "string", "enum": ["none", "yes_no_question", "wh_question", "negation", "emphasis"] }
        },
        "required": ["gloss", "kind", "nmm"],
        "additionalProperties": false
      }
    }
  },
  "required": ["caption", "tokens"],
  "additionalProperties": false
}
```

System prompt:
```text
You convert transcribed English speech into a sequence of ASL glosses for a signing avatar that Deaf viewers watch in real time.

How your output is used: the avatar performs each token in order. A token of kind "sign" plays a recorded sign from the vocabulary. A token of kind "fingerspell" is spelled letter by letter, which is slow to watch, so use a vocabulary sign whenever one carries the meaning. The "caption" is shown as text under the video.

Write the caption as the same speech with punctuation and capitalization fixed, filler words (um, uh, like) removed, and nothing else changed. Never summarize or add meaning.

For the tokens, follow ASL structure rather than English word order:
- Time expressions first (YESTERDAY, TOMORROW), then the topic, then the comment.
- Drop articles, forms of "to be", and most prepositions and auxiliaries.
- WH-question words (WHAT, WHERE, WHO, WHY, HOW) go at the end of the clause.
- Pronouns map to the vocabulary's ME / YOU / HE-SHE / WE / THEY if present.

Use only glosses that appear in <vocabulary> for kind "sign". When the speech uses a synonym of a vocabulary entry (for example "automobile" when CAR exists), use the vocabulary gloss. Names, places, brands and words with no vocabulary match become kind "fingerspell" with the word in capital letters. Where a sentence can be paraphrased into vocabulary signs without losing meaning, paraphrase rather than fingerspell long words.

Set "nmm" (facial grammar) on every token of a clause: "yes_no_question" for yes/no questions, "wh_question" for WH-questions, "negation" for negated clauses, "emphasis" for stressed words, otherwise "none".

If the speech is only noise or filler, return an empty token list and an empty caption.
```

### Function 2: `sign-to-speech`

Request: `{ tokens: { gloss: string, confidence: number, alternatives?: string[] }[], language?: string = "ASL", conversation_id: uuid }`, with at most 40 tokens.

Steps: call Claude with the system prompt below. The user content is `<signs>` followed by one line per token: `GLOSS (confidence 0.82; alternatives: X, Y)`, then `</signs>`. Insert the utterance with `input_text` set to the gloss string, then return `{ text, alternatives, needs_confirmation, fallback }`.

Fallback: join single-letter tokens that sit next to each other into one word. Then return the glosses lower-cased and joined with spaces, with the first letter capitalized, and set `needs_confirmation: true`.

Output JSON schema:
```json
{
  "type": "object",
  "properties": {
    "text": { "type": "string" },
    "alternatives": { "type": "array", "items": { "type": "string" } },
    "needs_confirmation": { "type": "boolean" }
  },
  "required": ["text", "alternatives", "needs_confirmation"],
  "additionalProperties": false
}
```

System prompt:
```text
You turn a sequence of recognized ASL signs into natural spoken English for a hearing person who does not know sign language. Your "text" is shown on screen and read aloud by text-to-speech, in the signer's voice, so write it in the first person exactly as the signer would say it.

The input comes from an imperfect sign recognizer. Each sign has a confidence from 0 to 1 and sometimes alternative readings. Single capital letters in a row are fingerspelling; join them into one word (a name or a term).

Rules:
- Use ASL grammar to recover the meaning: topic-comment order, time expressions first, WH-words at the end, omitted articles and forms of "to be".
- Write one or two short, plain sentences. Do not add facts, feelings, politeness or details that the signs do not support.
- If a sign below 0.6 confidence changes the meaning, choose the most plausible reading for "text", put up to two other complete readings in "alternatives", and set "needs_confirmation" to true. Otherwise "alternatives" is empty and "needs_confirmation" is false.
```
</edge_functions>

<frontend>
Routes, all protected except `/login` and `/room/:code`, which signs a guest in anonymously:
- `/login`: email and password sign-in and sign-up, plus "Continue as guest" (anonymous sign-in).
- `/live`: face-to-face mode, the main demo screen.
- `/room/:code` and `/room/new`: two-device mode.
- `/watch`: video mode.
- `/ar`: mobile camera mode.
- `/studio`: Sign Studio, where users record and manage signs.
- `/history`: past conversations and utterances, with a "Copy transcript" button.
- `/settings`: profile preferences.

Core modules, each in its own small file:

1. `useSpeechCaptions(lang)`: wraps `SpeechRecognition || webkitSpeechRecognition` with `continuous` and `interimResults` on, and restarts on `onend` while active. It emits `{ interim, finals$ }`. In unsupported browsers it returns `supported: false`, and the UI shows a typed-input fallback.

2. `useLandmarks(videoEl)`: runs HandLandmarker every frame and PoseLandmarker every other frame through `requestAnimationFrame` or `requestVideoFrameCallback`. It exposes the latest results and draws an optional debug overlay. Watch out: MediaPipe's handedness labels assume a mirrored selfie image. Verify the labels and swap them if needed.

3. Feature vector (`features.ts`):
   - Per frame, for each hand (left, then right): take the 21 landmarks (x, y, z), subtract the wrist (index 0), and divide by the wrist-to-middle-MCP distance (index 9). That gives 63 numbers per hand, all zero if the hand is missing.
   - Add both wrists' (x, y) relative to the shoulder midpoint, divided by shoulder width: 4 numbers. Each frame now has 130 numbers.
   - For a sign, resample the recorded frames to exactly 16 with linear interpolation and flatten, giving 2080 numbers.

4. Sign Studio (`/studio`):
   - The user picks or types a gloss (upper case) and its English words, sees a 3-2-1 countdown, then records for up to 3 seconds, or until they press stop.
   - Save one `signs` row holding both the `keyframes` (at 15 fps) and the `features`.
   - List the user's signs grouped by gloss, with sample count, preview and delete. Each gloss has a "Make public" toggle.
   - Prompt the user to record 3 samples per gloss. Offer a one-click "starter vocabulary" checklist: HELLO, ME, YOU, NAME, WHAT, HOW, THANK-YOU, PLEASE, YES, NO, HELP, UNDERSTAND, GOOD, WHERE, NICE, MEET, AGAIN, SLOW.

5. `AvatarPlayer` (canvas 2D), shared by every mode:
   - Draws a friendly, high-contrast figure on a dark background. The head is a circle at the nose point, with simple eyes and eyebrows. Add a torso and arms (shoulder → elbow → wrist).
   - Draw each hand as a 21-point skeleton using the standard MediaPipe hand connections, with thick rounded strokes. Give the dominant and non-dominant hands different colours.
   - Render the keyframe coordinates unmirrored, so the avatar looks like a person facing the viewer. The `mirror` setting flips x.
   - API: `enqueue(plan: Token[])`, `replayLast()`, `setSpeed(0.5–1.5)`, `pause()`.
   - For each token, play the first public-or-own recording of that gloss, interpolating between keyframes. Blend 120 ms between signs, and return to a rest pose when the queue empties.
   - Fingerspell tokens: for each letter, play `FS-<LETTER>` if it exists in the library. Otherwise show a large letter card for 350 ms.
   - Facial grammar from `nmm`: `yes_no_question` raises the eyebrows, `wh_question` furrows them, `negation` adds a small head-shake oscillation, and `emphasis` holds the sign 30% longer.
   - Show the current gloss and NMM badge under the figure.
   - If more than 8 tokens are queued, play at 1.25× and show a "catching up" badge.

6. `Recognizer` (`recognizer.ts`):
   - Load the features of all visible signs for the user's language once.
   - Classify with k-NN (k = 3, Euclidean) and pick the gloss by majority vote. Confidence is `clamp(1 - d_best / d_reject, 0, 1)`, where `d_reject` comes from a settings slider with a sensible default (set it from the median distance between different glosses in the library).
   - Segmentation modes:
     - "Hold to sign" is the default and most reliable. The user holds a big button or the spacebar while signing.
     - "Auto": a sign starts when a hand is visible and the wrist speed passes a threshold. It ends after 400 ms of stillness or when the hands leave the frame. Signs must last between 300 ms and 3 s.
   - Show recognized signs as chips in a "sentence tray". Draw chips below 0.6 confidence with a dashed border; tapping one swaps in the 2nd-best gloss. Chips can be removed.
   - "Speak" (or 1.5 s without signing, in auto mode) sends the tray to `sign-to-speech`. Show the sentence in large text, speak it with `speechSynthesis`, and show `alternatives` as tappable chips when `needs_confirmation` is true.

7. Live page (`/live`):
   - Desktop has two columns: the camera self-view (mirrored with CSS) with the landmark overlay, and the AvatarPlayer. Mobile stacks them.
   - Two large toggles: "Listen", for speech → sign, and "Read my signs", for sign → speech.
   - A big caption bar, scaled by the `caption_scale` setting. A "Type to speak" box and the quick-phrase buttons, which speak instantly and log as `sign_to_speech` with no model call.
   - Create a `conversations` row on first use.

8. Room (`/room/new`, `/room/:code`):
   - Create a 6-character code and show the share link and a QR code. Draw the QR with a tiny dependency-free generator if quick; otherwise show only the link.
   - Join `supabase.channel('room:'+code, { config: { presence: { key: userId }, broadcast: { self: false } } })`, then `track({ name, role })` on SUBSCRIBED.
   - The speaking device sends `caption` with interim text (throttled to 4 per second), plus `sign_plan` after the function returns. The signing device sends `signed_text`.
   - Add a "Pop out avatar" button that uses Document Picture-in-Picture (`documentPictureInPicture.requestWindow`) and a React portal, so the avatar and captions float over any video-call app. Fall back to `window.open` with a small window.

9. Watch (`/watch`):
   - The user picks a local video file and an optional `.vtt` file, or pastes direct URLs.
   - Use the native `<track>` with `mode = "hidden"`. Translate cues 3 ahead of playback, cached by cue start time, and enqueue each plan on `cuechange`.
   - Option, on by default: "Pause video until the avatar finishes".
   - With no caption track, offer "Use microphone" and run the speech hook while the video plays aloud.

10. AR (`/ar`, mobile first):
    - Rear camera (`facingMode: "environment"`), full screen, with FaceDetector running.
    - Place the caption bubble just above the largest detected face, smoothing its position with lerp 0.2. With no face, use a bottom caption bar.
    - Show the avatar as a picture-in-picture card in the bottom-right corner. Use large type and a high-contrast option.

11. PWA: add `manifest.webmanifest` and icons so the app can be added to the home screen. Add no service worker caching (out of scope).
</frontend>

<accessibility>
- Meet WCAG 2.2 AA contrast, give every control a visible focus style, and make everything keyboard reachable (the spacebar is hold-to-sign).
- Captions use `aria-live="polite"`, on final text only, so screen readers are not flooded.
- Use no sound-only feedback. Every alert is visual, plus a vibration (`navigator.vibrate`) on mobile.
- Respect `prefers-reduced-motion` for UI animations. The avatar itself still animates.
- Honour the caption size, high contrast, avatar speed, mirror, TTS voice and TTS rate settings everywhere.
</accessibility>

<security_and_privacy>
- RLS everywhere, and no service-role key anywhere. The Anthropic key exists only as a Supabase secret.
- Camera and microphone start only on an explicit user action, and a visible indicator shows while they run.
- Store landmarks only, never frames or audio. Note that Chrome's Web Speech API sends audio to the browser vendor's speech service, and say so in Settings.
- Rooms are public broadcast channels guarded only by their random code. This is acceptable for the hackathon; list private channels in the README roadmap.
</security_and_privacy>

<build_plan>
Work through these phases in order. Each phase has a time box and a checkpoint. At the end of each phase, run `npm run build` and fix every error. Then give me a "test this now" checklist of at most 4 lines and wait for me to say "next". If you hit the time box, cut scope inside the phase (note what you cut) rather than overrunning.

Phase 0 (0–8 min), scaffold:
- Vite, React, TypeScript, Tailwind, React Router, and the Supabase client from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
- An `.env.example`, an app shell with a nav bar, and the footer note.

Phase 1 (8–18 min), Supabase:
- `supabase init`, the migration, and `supabase db push` to the linked project.
- `supabase gen types typescript --linked > src/lib/database.types.ts`.
- The `/login` page and protected routes.
- Checkpoint: I can sign up, sign in, continue as guest, and see my profile row.

Phase 2 (18–35 min), computer vision core:
- `useLandmarks`, `features.ts`, Sign Studio and `AvatarPlayer`.
- Checkpoint: I record HELLO and the avatar replays it.

Phase 3 (35–50 min), speech → sign:
- `speech-to-sign`, `useSpeechCaptions`, and the Listen half of `/live`.
- Checkpoint: I say "Hello, what is your name?" and see the caption, while the avatar signs HELLO YOU NAME WHAT with furrowed eyebrows.

Phase 4 (50–65 min), sign → speech:
- `Recognizer`, the sentence tray, `sign-to-speech`, TTS, Type to speak, and quick phrases.
- Checkpoint: I sign HELLO ME NAME plus fingerspelling and hear a sentence spoken.

Phase 5 (65–80 min), modes:
- Build Room first (Realtime, guest join, Picture-in-Picture), then Watch. Build AR only if time remains.
- Checkpoint: speech on my phone makes the avatar sign on my laptop.

Phase 6 (80–90 min), ship:
- `supabase functions deploy speech-to-sign` and `supabase functions deploy sign-to-speech`, then deploy the frontend.
- Update the README: setup, architecture, limitations, roadmap, and a 3-minute demo script.

While you work on Phases 3–5, I record vocabulary in Sign Studio on a second device. Do not block on that.
</build_plan>

<working_agreement>
- Choose the simplest approach that works. Add no abstractions for features that are not in this prompt.
- Keep files under about 200 lines, and make each module do one thing.
- Do not guess library APIs. When unsure, read the types in `node_modules` (or the Deno types) before writing.
- If something blocks you for more than 5 minutes, switch to a simpler fallback, add a line to "Known limitations" in the README, and move on.
- Never commit `.env` files or keys. Commit after every phase with a clear message.
- Do not ask me questions unless you are truly blocked. Make a sensible choice and state it in one line.
</working_agreement>

<definition_of_done>
- Both directions work end to end on the deployed URL: speech → caption → avatar, and sign → sentence → spoken audio.
- Auth works with both email/password and guest sign-in. All five tables have RLS, and both Edge Functions are deployed and logging utterances.
- At least one of Room or Watch works, and the README contains this demo script:
  1. Sign in. Show Sign Studio with the recorded vocabulary.
  2. Live: speak a question. Show the caption, the avatar signing, and the facial grammar.
  3. Live: sign a reply. Show the sentence tray, the spoken sentence, and the confirmation chips.
  4. Room: join from a phone as a guest. Show the avatar popped out over a video call.
  5. History: show the saved transcript. Close on the limitations and roadmap.
</definition_of_done>
