# OmniGoal Tracker

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vitejs.dev)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com)
[![OpenAI](https://img.shields.io/badge/OpenAI-gpt--5--mini-412991?logo=openai&logoColor=white)](https://openai.com)

A personal goal-tracking dashboard that pulls together learning, fitness, projects, code practice, and news into one app — with an AI coach (OpenAI `gpt-5-mini`) that gives daily briefings and weekly reports based on your real data.

Built with React + TypeScript + Vite. Cloud sync via Supabase. Optional automated Fitbit sync via GitHub Actions.

![OmniGoal Tracker dashboard](assets/dashboard.png)

## Why I built this

Every New Year I'd write down the same kinds of goals — get healthier, ship more projects, level up technically, stay on top of what's happening in the field — and every year I'd track them across half a dozen different apps, spreadsheets, and notebooks until the friction killed momentum by February.

This year I decided to stop renting that problem and build the system I actually wanted: one place where my workouts, body data, learning stacks, project roadmap, code practice, and industry news all live together, with an AI coach that can see across all of it and tell me where I'm slipping. OmniGoal Tracker is that system.

## Project status

The core works. I use it daily. But this is a personal project I built for myself first, so plenty of features are still rough or missing:

- The OpenAI key is currently bundled into the client — fine for a private deploy, needs a backend proxy before going public.
- It's single-user by design (no auth, no multi-tenancy).
- Cloud sync uploads the full app state on every change — pragmatic, not optimal.
- No automated tests yet.
- Several components could be split up and the AI prompts could be tuned a lot further.

Open-sourcing it as a starting point — for myself to keep improving, and for anyone who wants to fork it and build their own version.

## Features

- **Dashboard** — at-a-glance overview of every tracker, plus an AI-generated daily briefing.
- **Learning Goals** — track skill stacks and topics you're working through.
- **Body Tracker** — weight, sleep, activity, heart rate, and other Fitbit metrics on a time series. Includes derived stats (rolling averages, trends).
- **Workout Lab** — workout program tracking with progressive overload.
- **Code Master** — AI-generated SQL / coding challenges scaled to your level, with submission grading.
- **Project Roadmap** — quarterly project boards with goals and status.
- **News Update** — curated RSS aggregator focused on AI / data engineering content (also available as a standalone Streamlit app in `streamlit_news/`).
- **Smart Alerts** — surface anomalies in health and progress data.
- **API Cost Tracker** — live token usage and $ spend on the OpenAI API.
- **Settings** — manual cloud-key overrides, data import/export, sync controls.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind, lucide-react icons
- **AI:** OpenAI `gpt-5-mini` (chat completions, JSON mode)
- **Cloud sync:** Supabase (Postgres + REST)
- **Health data:** Fitbit Web API (OAuth 2.0)
- **Automation:** GitHub Actions (daily Fitbit sync at 14:00 UTC)
- **News module:** Python + Streamlit + feedparser

## Run locally

**Prerequisites:** Node.js 20+, Python 3.11+ (only if you want Fitbit sync or the Streamlit news app).

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your own values:
   ```bash
   cp .env.example .env
   ```
   - `OPENAI_API_KEY` — required for any AI feature
   - `VITE_SUPABASE_URL` / `VITE_SUPABASE_KEY` — required for cloud sync (otherwise the app falls back to localStorage)
   - `FITBIT_CLIENT_ID` / `FITBIT_CLIENT_SECRET` — only needed for the Fitbit sync script
3. Run the dev server:
   ```bash
   npm run dev
   ```

> ⚠️ **Security note:** Vite inlines `OPENAI_API_KEY` into the client bundle, so the key is visible to anyone who loads the deployed site. Only deploy this to a private/auth-gated host, or move OpenAI calls behind a backend (e.g. a Supabase edge function) before exposing it publicly.

## Optional: Fitbit auto-sync

A GitHub Action in [.github/workflows/fitbit_sync.yml](.github/workflows/fitbit_sync.yml) runs daily and pulls your Fitbit data into Supabase.

Setup is documented in detail in [scripts/SETUP_GUIDE.md](scripts/SETUP_GUIDE.md). Short version:

1. Create a Fitbit app at <https://dev.fitbit.com>.
2. Run `python scripts/get_fitbit_tokens.py` once to do the OAuth dance and capture initial tokens.
3. Insert the tokens into the `api_secrets` table in Supabase.
4. Add `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `FITBIT_CLIENT_ID`, and `FITBIT_CLIENT_SECRET` as GitHub Action secrets.

The workflow refreshes tokens automatically.

## Project layout

```
.
├── App.tsx                    # Top-level layout, sidebar, sync orchestration
├── components/                # One file per tab (Dashboard, BodyTracker, …)
├── services/
│   ├── openaiService.ts       # OpenAI client + token/cost tracking
│   ├── geminiService.ts       # Adapter that calls openaiService (legacy name)
│   ├── supabaseClient.ts      # Cloud sync + manual key fallback
│   ├── healthDerived.ts       # Rolling averages, derived stats
│   ├── aiCoach.ts             # Daily briefings, weekly reports, goal suggestions
│   └── ...
├── scripts/                   # Python: Fitbit OAuth, daily sync, CSV import
├── streamlit_news/            # Standalone Streamlit news aggregator
└── .github/workflows/         # CI / scheduled sync
```

## License

MIT — do whatever you want with it.
