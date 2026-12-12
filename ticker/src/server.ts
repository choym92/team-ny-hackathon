// Neighborhood Ticker server: GET /api/board (NDJSON, one line per row as it finishes),
// GET /api/row?name=&borough= (add a neighborhood), POST /api/explain, and the one-page interface.
import { config } from "dotenv";
import express from "express";
import { fileURLToPath } from "node:url";
import { NEIGHBORHOODS, rateNeighborhood, symbolFor, type Neighborhood, type Row } from "./board.js";
import { explain } from "./explain.js";
import { newReceipt } from "./tavily.js";

const root = fileURLToPath(new URL("..", import.meta.url));
config({ path: [`${root}.env`, `${root}../.env`], quiet: true });

const CACHE_MS = 15 * 60_000;
const neighborhoods: Neighborhood[] = [...NEIGHBORHOODS];
const rows = new Map<string, Row>();
let asOf = 0;

const app = express();
app.use(express.json());
app.use(express.static(`${root}public`));

app.get("/api/board", async (req, res) => {
  res.type("application/x-ndjson");
  const send = (obj: object) => res.write(JSON.stringify(obj) + "\n");
  const fresh = Date.now() - asOf < CACHE_MS && rows.size >= neighborhoods.length;
  if (fresh && req.query.refresh !== "1") {
    for (const n of neighborhoods) send({ type: "row", row: rows.get(n.symbol) });
    return void res.end(JSON.stringify({ type: "done", asOf: new Date(asOf).toISOString(), cached: true }) + "\n");
  }
  const started = Date.now();
  const receipt = newReceipt();
  await Promise.all(
    neighborhoods.map(async (n) => {
      try {
        const row = await rateNeighborhood(n, receipt);
        rows.set(n.symbol, row);
        send({ type: "row", row });
      } catch (err) {
        console.error(`[board] ${n.name}: ${err instanceof Error ? err.message : err}`);
        send({ type: "error", symbol: n.symbol, name: n.name, message: err instanceof Error ? err.message : String(err) });
      }
    }),
  );
  asOf = Date.now();
  const seconds = Math.round((Date.now() - started) / 100) / 10;
  console.log(`[board] ${JSON.stringify({ ...receipt, seconds })}`);
  res.end(JSON.stringify({ type: "done", asOf: new Date(asOf).toISOString(), cached: false, receipt: { ...receipt, seconds } }) + "\n");
});

app.get("/api/row", async (req, res) => {
  const name = typeof req.query.name === "string" ? req.query.name.trim().slice(0, 60) : "";
  const borough = typeof req.query.borough === "string" ? req.query.borough.trim().slice(0, 30) : "";
  if (!name) return void res.status(400).json({ error: "name is required" });
  let symbol = symbolFor(name);
  while (neighborhoods.some((n) => n.symbol === symbol && n.name !== name)) symbol += "X";
  const n = { symbol, name, borough: borough || "New York City" };
  try {
    const receipt = newReceipt();
    const row = await rateNeighborhood(n, receipt);
    if (!neighborhoods.some((x) => x.symbol === symbol)) neighborhoods.push(n);
    rows.set(symbol, row);
    res.json({ row, receipt });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.post("/api/explain", async (req, res) => {
  const row = rows.get(String(req.body?.symbol ?? ""));
  if (!row) return void res.status(404).json({ error: "Load the board first, then pick a neighborhood." });
  try {
    res.json(await explain(row));
  } catch (err) {
    console.error(`[explain] ${err instanceof Error ? err.message : err}`);
    res.status(502).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "127.0.0.1";
app.listen(port, host, () => console.log(`Neighborhood Ticker on http://${host === "0.0.0.0" ? "localhost" : host}:${port}`));
