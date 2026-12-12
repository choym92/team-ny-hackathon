# Vera NYC

Ask once about what's happening in New York. Vera NYC finds it, fits it around your day, prepares the next steps, and remembers what happened.

Built at the Claude Community x Tavily Build Day, New York, December 12, 2026. The full plan is in [PRD.md](PRD.md).

## The problem
New Yorkers miss local events, and lose what they gain from the ones they attend, because finding, planning and remembering each happen in a different app.

## What it does
- **Find:** Tavily searches the live web. If an event is missing its time or place, one follow-up round looks for it.
- **Fit:** each event is checked against a calendar, and conflicts are named.
- **Coordinate:** Plan it prepares a Google Calendar entry, directions and an editable message. Nothing is sent for you.
- **Remember:** notes are filed as Markdown in topic folders, with your exact words kept.

## How Claude and Tavily work together
Claude (`claude-opus-5-5`) reads the request and chooses a tool. Every web search goes through Tavily Search and Extract. Plain code handles calendar conflicts, links, and checks that each event's source came from the search and that its quoted date appears on the page. Each answer ends with a receipt of real searches, credits, tokens and seconds.

## Run it
Needs Node 24 and two API keys.

```bash
npm install
cp .env.example .env   # add ANTHROPIC_API_KEY and TAVILY_API_KEY
npm run dev            # http://localhost:3000
npm test
```

## Today's limits
- The calendar is sample data with fictional people (`data/calendar.json`).
- It runs on one laptop for one person. Notes stay in `notes/`, which is not committed.
- iMessage, the iPhone shortcut and Google sign-in are planned, not built.
