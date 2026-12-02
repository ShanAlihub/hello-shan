# Hello Shan

Voice-first Urdu, Roman Urdu, and English personal assistant built for the **GDG Live Pakistan "Agents of Change" Buildathon** (deadline: Fri Dec 4, 2026).

Hello Shan helps everyday users and families place calls, save reminders, check schedules, and safely prepare payments through natural talk-to-talk voice commands with an ask-first safety model.

## Features

- **Voice Talk-to-Talk (`Home` & `FloatingMic`)**: Continuous Web Speech API conversation loop with 1.2s silence auto-send, barge-in interruption, short-term memory, Urdu/Roman Urdu/English intent matching, text-input fallback, and **Slow Mode** (`0.75x` speech rate, one item at a time).
- **Custom Wake Name & Personalization (`Settings`)**: Default `"Hello Shan"` wake phrase (any custom wake name allowed), 10 language presets, male/female speech preference, morning briefing time picker (default `08:00`), and optional client-side Gemini API key.
- **Ask-First Safety (`src/lib/agent.ts`)**: Routine intents (reminders, alarms, schedule, weather, calls) run directly; security actions (`pay`, `send_message`, `delete`, `form_fill`, `class_update`) always read back details and require explicit confirmation.
- **Dashboard (`Dashboard`)**: Task stats, next morning briefing time, streak & freeze controls, weekly summary share card, interactive reminders, recent activity log, and referral code.
- **6-Tab Admin Panel (`/admin`, session-guarded via `/admin/login`)**:
  - **Overview**: Total users, active paid plans, pending verifications, demo revenue, total invites, **K-factor** (`invites per user × conversion rate`), active streaks, and Day-7 retention marker.
  - **Payment Methods**: Extensible provider registry seeded with `Manual` (JazzCash / EasyPaisa / NayaPay — **enabled v1 live path**), Pakistani/global adapters (`SadaBiz`, `NayaPay Arc`, `Safepay`, `PayFast`, `JazzCash API`, `Easypaisa API`, `Raast`, `Paddle`, `Lemon Squeezy`, `DPay` aggregator), and region-blocked rows (`Stripe`, `PayPal`, `Razorpay` disabled with Pakistan availability reasons), plus simulated connection checks and an add-provider form.
  - **Verifications**: Review queue for manual wallet transfers and demo card requests with **Approve & Activate** (updates user plan & logs activity) and **Reject** (with reason).
  - **Plans**: Edit plan pricing, features, trial days, and per-provider product IDs without code; add or delete plans (except Free).
  - **Users**: Demo user directory with plan, streak, referrals, and suspend/activate toggle.
  - **Settings**: Change admin display name and password (`changeAdminPassword()`), plus session notice.
- **Pricing & Checkout (`/pricing`)**: Shows only admin-enabled payment methods. Manual methods display wallet numbers and a proof submission form; card/gateway methods display a demo card form (`Demo — no real charge is made`) routed to the same verification queue.
- **5-Part Viral Loop (`/loop` — "Invite & Earn")**:
  1. **Streaks & Freeze**: 1 completed voice task/day extends streak; 1 weekly streak freeze; milestone WhatsApp share cards at 7 / 30 / 100 days.
  2. **Referrals ("Invite 4–5 friends")**: Progress tracker (`X/5`), referral code + link, `+2 trial days` per invite for free users (up to `+30`) or `+30 voice minutes` per invite for paid users, and friend status list.
  3. **Shareable Results**: Post-task invite & result share card on Home plus weekly summary card on Dashboard/Loop with WhatsApp share links.
  4. **Family League**: Weekly leaderboard (Ammi, Ahmad, Sara, Farhan) with winner badge and **"Announce winner by voice"**.
  5. **Content Loop**: Every share card carries the app name + link, and `/loop` includes a quick FAQ for link visitors.

## How to Run

```bash
npm install
npm run dev      # Start local Vite dev server
npm run lint     # Run oxlint
npm run build    # Type-check (tsc -b) and build production bundle to dist/
```

## Demo Notes

- **Pre-seeded store**: Users, plans (`Free`, `Pro`, `Premium`), payment providers, reminders, family league, streak state, referral invites, and one sample pending payment verification are seeded automatically in `localStorage` (`hello_shan_store_v1`).
- **Admin Portal**: Navigate to `/#/admin/login` (seed admin email: `gshan786ali@gmail.com`; password is held by the project owner and verified via SHA-256).
- **Optional Gemini Chat**: Paste a Gemini API key in **Settings** (`localStorage` only) to handle open-ended queries when local intents do not match.

## Architecture

- **Frontend**: Vite + React 19 + TypeScript + `react-router-dom` (`HashRouter`)
- **State**: Client-side `localStorage` store (`src/lib/store.ts`) + `sessionStorage` admin guard + custom `hello-shan-store-updated` sync event
- **Voice Engine**: Browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition` + `speechSynthesis`) orchestrated in `src/lib/voiceEngine.ts`, `src/lib/agent.ts`, `src/lib/intents.ts`, and `src/lib/voice.ts`
- **Deployment**: Static SPA configured for Vercel (`vercel.json`)

## Honest Limitations

- **No live payment gateway**: Manual JazzCash / EasyPaisa / NayaPay verification is the v1 checkout path. Gateway/card flows and provider connection tests are simulated client-side with no real charges or external gateway calls.
- **Browser voice support**: Microphone speech recognition requires a Chromium-based browser (Chrome/Edge) with mic permissions; other browsers fall back gracefully to the text command input.
- **Wake-word detection**: Always-on background wake-word listening requires the native Android APK, not this browser demo.
- **Demo-grade auth & keys**: Admin credentials, session state, and demo provider keys are stored in browser `localStorage`/`sessionStorage` for buildathon demonstration. Server-side authentication, encrypted secret storage, and live webhooks are post-submission milestones.
