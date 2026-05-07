# Contributing

Thanks for stopping by — this started as a personal project, but contributions are welcome if something here is useful to you.

## Ways to contribute

- **Bug reports** — open an issue with steps to reproduce, expected vs. actual behavior, and your environment.
- **Feature ideas** — open an issue describing the use case before opening a PR for anything large.
- **Pull requests** — small, focused PRs are easier to review than big ones.

## Local setup

See the [README](README.md#run-locally) for full instructions.

```bash
git clone https://github.com/hummaam27/omnigoal-tracker.git
cd omnigoal-tracker
npm install
cp .env.example .env   # fill in your own keys
npm run dev
```

## Style

- TypeScript, no `any` if you can avoid it.
- Keep components in `components/`, side-effecting code in `services/`.
- Match the existing Tailwind class style (it's pretty utility-heavy).
- Conventional commit prefixes are nice but not required: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`.

## Things I'd genuinely love help with

- Moving the OpenAI key behind a Supabase edge function or other backend proxy so the app can be deployed publicly.
- Multi-user support / auth.
- Tests.
- Splitting up the larger components (`CodeMaster`, `BodyTracker`).
- Tuning the AI prompts in `services/aiCoach.ts`.

## Code of conduct

Be decent. That's it.
