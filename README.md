# Team NY — Hackathon (2026-12-12)

> One-line pitch: _TBD_

## Team

| Name | GitHub | Role |
|------|--------|------|
| Paul Cho | [@choym92](https://github.com/choym92) | |
| Ben Cole | [@BenCole-1](https://github.com/BenCole-1) | |

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in ANTHROPIC_API_KEY and TAVILY_API_KEY (ask Paul for the Tavily key)
npm run dev                  # http://localhost:3000
```

## How it works

- `lib/agent.ts`: Claude (`claude-opus-5-5`) runs a tool-calling loop with two Tavily tools,
  `tavily_search` (live web/news search) and `tavily_extract` (read full pages). Claude decides
  what to search. Each question is capped at 8 Tavily calls to protect credits.
- `app/api/ask/route.ts`: streams each search, the sources and the final answer to the browser.
- `app/page.tsx`: shows the live research log, the answer with an "as of" timestamp, and sources.

To build an idea on top of this, change `SYSTEM` in `lib/agent.ts` and the UI in `app/page.tsx`.

## Rules for the day

- `main` must always run. Work on a branch, merge via PR (or fast-forward if tiny).
- Pull before you start, push small commits often.
- Never commit secrets. Put keys in `.env` (git-ignored) and list the names in `.env.example`.
- Every commit on this repo is from the hackathon window (judges may check).
