# Neighborhood Ticker

Every NYC neighborhood trades like a stock on this week's local news. Tavily pulls the past week's
news for each neighborhood, Claude rates each story's impact on residents (-5 to +5), and the board
shows an index, the 24-hour move and a 7-day line. Click a row to see the stories behind the move,
then **Why did it move?** to have Claude read the top stories and check for follow-ups.

- **Index** = 100 + the sum of the week's story impacts. **24h** = the impacts of stories published
  in the last day. Both are computed in code from Claude's per-story ratings.
- Claude drops stories that aren't mainly about the neighborhood (same-named places elsewhere,
  citywide stories that only mention it).
- Every story links to its source. A receipt shows the Tavily credits, Claude tokens and seconds.

## Run it

```bash
cd ticker
npm install
npm run dev            # http://localhost:3001
```

Keys come from `ticker/.env` or the repo-root `.env`: `ANTHROPIC_API_KEY` and `TAVILY_API_KEY`.
A full refresh costs 12 Tavily credits (one basic news search per neighborhood) and 12 Claude calls.
The board is cached for 15 minutes; **Refresh** pulls it live. `TICKER_MODEL` and `TICKER_EFFORT`
(default `low`) change the rating model and effort.

## Files

| Path | What it does |
|---|---|
| `src/board.ts` | Neighborhood list, Claude's rating prompt and schema, index math |
| `src/explain.ts` | "Why did it move?": Claude with Tavily search and extract tools |
| `src/tavily.ts` | Tavily Search (news) and Extract, with timeout, one retry and credit counting |
| `src/server.ts` | Express server: `/api/board` (NDJSON), `/api/row`, `/api/explain` |
| `public/index.html` | The board |
