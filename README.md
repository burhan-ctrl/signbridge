# SignBridge

SignBridge is a two-way bridge between spoken language and sign language for Deaf, hard-of-hearing and non-speaking people. It turns speech (live, on a call, or in a video) into captions and a signing avatar, and turns signing seen by the camera into text and spoken audio.

> Status: a hackathon prototype built on Supabase (Auth, Postgres with RLS, two Edge Functions, Realtime) and Claude. It is experimental and is not a replacement for a qualified interpreter.

## Run locally

Requires Node 22.22 or later.

```bash
npm install
cp .env.example .env.local   # then add your Supabase project URL and anon key
npm run dev                  # http://localhost:5173
```

`npm run build` type-checks and builds; `npm run lint` runs oxlint.

## Deploy

**1. Create the Supabase project** (a nearby region, such as Mumbai or Singapore). Then in the dashboard:
- Authentication → Sign In / Providers: Email **on**, "Confirm email" **off**, "Allow anonymous sign-ins" **on**.
- Realtime → Settings: leave "Private channels only" **off** (rooms use public broadcast channels).
- Edge Functions → Secrets: add `ANTHROPIC_API_KEY`.

**2. Push the database and functions** from a computer with Node 22.22+ (`<project-ref>` is the ID in your project URL):

```bash
npm install
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
npm run functions:deploy
```

**3. Deploy the website** on Vercel: import the GitHub repo (it detects Vite), add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from Project Settings → API, and deploy. `vercel.json` (or `public/_redirects` on Netlify) sends links like `/room/K7P2QX` to the app.

**4. Point Supabase Auth at the site:** Authentication → URL Configuration: set the Site URL to the Vercel URL and add `https://<your-site>/**` to the redirect URLs.

**5. Smoke test:** open the site, continue as a guest, and type "Hello, what is your name?" on Live. Then record signs in Sign Studio: the avatar and the recognizer only know recorded signs.

## What it does

| Direction | Pipeline |
|---|---|
| **Speech → Sign** | Microphone or video captions → speech-to-text → Claude rewrites the text in sign-language word order (gloss) → an avatar signs it next to the video or camera feed, with facial grammar |
| **Sign → Speech** | Camera → MediaPipe hand and pose landmarks → sign recognition → Claude writes a natural sentence → large text and text-to-speech |

The app has four modes:
- **Live**: face to face on one device.
- **Room**: two devices linked over Supabase Realtime. A guest joins from a link without signing up. The avatar can pop out into a picture-in-picture window that floats over Zoom, Meet or Teams.
- **Watch**: a video with its caption track. The avatar signs beside it, and the video can pause until the avatar catches up.
- **AR**: the phone camera. Captions float next to the speaker's face.

## Building it in 90 minutes

[`PROMPT.md`](./PROMPT.md) is a complete build prompt for an AI coding agent such as Claude Code or Cursor's agent mode. It is split into six time-boxed phases, each with a checkpoint.

**Before the clock starts** (if the contest rules allow preparation):
1. Create the Supabase project. In Auth, turn off **Confirm email** (the default email sender is heavily rate-limited, so you will be locked out while testing) and turn on **Anonymous sign-ins**.
2. Install the Supabase CLI, run `supabase login`, and keep the project ref handy.
3. Get an Anthropic API key from the Claude Console. You will store it with `supabase secrets set ANTHROPIC_API_KEY=...`.
4. Use Node 20 or later and Chrome or Edge (the Web Speech API and Document Picture-in-Picture work best there).
5. Choose your sign language. Practise the ~18 starter signs listed in `PROMPT.md`, learned from Deaf-led sources, so you can record them quickly.

**During the build:**
- Start the agent with: *"Read PROMPT.md. Do Phase 0, then stop at the checkpoint."* Say "next" after you have checked each checkpoint in the browser. Feeding phases one at a time keeps the agent from drifting.
- From Phase 3 onwards, record vocabulary in Sign Studio on a second device while the agent keeps building. Three samples per sign is enough.
- If you fall behind, cut AR first, then Watch. Never cut the two core directions.

| Time | Phase | Checkpoint |
|---|---|---|
| 0–8 min | Scaffold | App shell runs |
| 8–18 min | Supabase schema, RLS, Auth | Sign up, sign in, guest sign-in |
| 18–35 min | MediaPipe, Sign Studio, avatar | Record HELLO; the avatar replays it |
| 35–50 min | `speech-to-sign` function | Speech → caption → avatar signs |
| 50–65 min | Recognizer, `sign-to-speech` function | Signing → spoken sentence |
| 65–80 min | Room, then Watch, then AR if time | Phone speech → laptop avatar |
| 80–90 min | Deploy and README | Live URL and demo script |

## Architecture

```
Browser (Vite + React)                         Supabase
───────────────────────                        ─────────────────────────────────
Web Speech API ── text ──────────────────────► Edge Fn: speech-to-sign ──► Claude
MediaPipe (hands + pose) ── gloss tokens ────► Edge Fn: sign-to-speech ──► Claude
Canvas avatar ◄── sign plan                    Postgres + RLS: profiles, signs,
speechSynthesis ◄── sentence                     conversations, utterances, phrases
Realtime channel room:{code} ◄──────────────►  Realtime (broadcast + presence)
                                               Auth (email/password + anonymous)
```

Video and audio never leave the device. Only normalized landmark numbers and text are stored. The one exception is Chrome's Web Speech API, which sends audio to the browser vendor's speech service; the Settings page says so.

## What makes it different

Most products do only one of these: captions (Live Transcribe, Ava), avatar translation of written text (Hand Talk, Signapse), or sign recognition. SignBridge aims to be distinctive by combining the following:

1. **Both directions in one conversation**, linked across two devices. The hearing person only needs to open a link.
2. **Facial grammar on the avatar.** Questions and negation appear on the face, not just in the hands. Hands-only avatars are a common complaint from Deaf viewers.
3. **Honest confidence.** Recognized signs below the confidence threshold appear as dashed chips with alternatives, and Claude asks for confirmation instead of guessing.
4. **A personal, community sign library.** Users record their own signs, name signs and regional variants; the same recording drives both the avatar and the recognizer.
5. **Works alongside existing call apps.** The avatar pops out over Zoom, Meet or Teams through picture-in-picture, so there is no new calling app to adopt.
6. **Speaker-anchored captions in AR.** Captions follow the speaker's face, so the reader can watch the person and the words together.
7. **Privacy by design.** Computer vision runs on the device, only landmarks are stored, and RLS protects every table.

### Next features, roughly ordered by impact

- **Sound awareness alerts**: doorbell, alarm, siren, a baby crying, or someone calling your name. Detection runs on the device (MediaPipe Audio Classifier) and the alert is a flash plus vibration.
- **Chrome extension**: reads the caption text YouTube, Meet and Zoom already show on the page and drives the avatar in a side panel, with no audio processing at all.
- **Lecture mode**: after a talk, Claude writes a plain-language summary and a glossary of key terms with their signs, as a study aid for Deaf students.
- **Learn mode**: hearing people practise signs, and the same recognizer scores them. More hearing signers means fewer communication barriers.
- **A 3D avatar**: drive a VRM avatar (three.js with `@pixiv/three-vrm`) from the recorded landmarks, and record facial blendshapes with MediaPipe FaceLandmarker so expressions are captured, not hand-coded.
- **Sign search with pgvector**: store feature vectors in Postgres and search the community library by "sign it to find it".
- **Domain packs** (doctor visits, pharmacy, transport, school) and an **emergency card** ("I am Deaf, please write").
- **Personal voice text-to-speech** for non-speaking users, using the operating system's personal voice features or a consented voice clone.
- **Multiple sign languages** (ASL, BSL, PSL, ISL and more), each with its own vocabulary and grammar rules written with native signers.
- **Captions on smart glasses**, and private Realtime channels with authorization for rooms.

## What a real product needs beyond the hackathon

- **Deaf people on the team**, paid as co-designers, signers and testers, not consulted at the end. ("Nothing about us without us.")
- **Native signers to record the library** and a sign-language linguist to write and review the gloss rules for each language.
- **Real recognition**. Continuous sign-language recognition needs sequence models trained on large datasets such as WLASL, MS-ASL and How2Sign. Check every licence: many are research-only. Test across skin tones, lighting conditions, left-handed signers and regional dialects.
- **Streaming speech-to-text** (for example, Whisper-class models) for tab audio, noisy rooms and browsers without the Web Speech API, plus speaker labels.
- **Built-in calling** (WebRTC) if the app should carry calls itself rather than sit beside them.
- **Legal and privacy work**:
  - Consent for recording and transcription (some places require every party's consent).
  - Treat landmark data as potentially biometric (GDPR, Illinois BIPA).
  - Accessibility compliance (WCAG 2.2, ADA, European Accessibility Act).
  - Clear disclaimers for medical, legal and emergency use.
- **Evaluation**: speech-to-text word error rate, recognition accuracy, end-to-end latency (target under 1.5 s), and above all comprehension scores from Deaf users.

## Known limitations of this prototype

- The avatar signs only words in the recorded library. Everything else is fingerspelled.
- Recognition handles isolated signs against a small recorded vocabulary. It does not understand continuous signing.
- The gloss rules are simplified ASL structure. They are a starting point, not a translation.
