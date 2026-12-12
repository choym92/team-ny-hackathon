import Anthropic from "@anthropic-ai/sdk";
import express from "express";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { Agent, UserError } from "./agent.ts";
import { schedule } from "./calendar.ts";
import { Notes } from "./notes.ts";
import { nowInNewYork } from "./time.ts";

const notes = new Notes();
const agent = new Agent(notes);
const app = express();
app.use(express.json({ limit: "50kb" }));
app.use(express.static(fileURLToPath(new URL("../public", import.meta.url))));

const friendly = (e: unknown) => {
  if (e instanceof UserError) return e.message;
  console.error(e);
  if (e instanceof Anthropic.AuthenticationError) return "The Claude API key was rejected. Check .env.";
  if (e instanceof Anthropic.RateLimitError) return "Claude is rate limited. Wait a few seconds and try again.";
  if (e instanceof Anthropic.APIConnectionError) return "Can't reach Claude. Check the internet connection.";
  if (e instanceof Anthropic.APIError) return `Claude returned an error (${e.status}).`;
  return "Something went wrong. Check the server log.";
};

app.get("/api/status", (_req, res) => {
  res.json({
    claude: Boolean(process.env.ANTHROPIC_API_KEY), tavily: Boolean(process.env.TAVILY_API_KEY),
    calendar: schedule(nowInNewYork()),
  });
});

// Streams progress lines, then one result line (newline-delimited JSON).
app.post("/api/ask", async (req, res) => {
  const body = z.object({ text: z.string().trim().min(1).max(4000) }).safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: "Type or say something first." }); return; }
  res.setHeader("Content-Type", "application/x-ndjson");
  const send = (x: unknown) => res.write(`${JSON.stringify(x)}\n`);
  try {
    send({ type: "result", ...(await agent.run(body.data.text, nowInNewYork(), (message) => send({ type: "progress", message }))) });
  } catch (e) {
    send({ type: "error", message: friendly(e) });
  }
  res.end();
});

const s = z.string().max(500);
const PlanBody = z.object({
  title: s, date: s, start_time: s, end_time: s, venue: s, address: s, source_url: z.url({ protocol: /^https?$/ }),
});
app.post("/api/plan", async (req, res) => {
  const body = PlanBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: "That event is missing details." }); return; }
  try { res.json(await agent.plan(body.data, nowInNewYork())); }
  catch (e) { res.status(502).json({ error: friendly(e) }); }
});

app.get("/api/notes", (_req, res) => { res.json(notes.list()); });
app.get("/api/notes/:id", (req, res) => {
  const n = notes.read(req.params.id);
  if (n) res.json(n); else res.status(404).json({ error: "Note not found." });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, "127.0.0.1", () => console.log(`Vera NYC: http://localhost:${port}`));
