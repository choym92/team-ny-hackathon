// Vera NYC server: POST /api/ask, GET /api/notes, GET /api/notes/:id, and the one-page interface.
import { config } from "dotenv";
import express from "express";
import { fileURLToPath } from "node:url";
import { ask } from "./agent.js";
import { loadCalendar } from "./calendar.js";
import { memoryMarkdown, readMemory, saveMemoryMarkdown } from "./memory.js";
import { reflect } from "./reflect.js";
import { readIndex, readNote, writeNoteBody } from "./notes.js";

const root = fileURLToPath(new URL("..", import.meta.url));
config({ path: [`${root}.env`, `${root}../.env`], quiet: true });

const app = express();
app.use(express.json());
app.use(express.static(`${root}public`));
app.use("/vendor", express.static(`${root}node_modules/vis-network/standalone/umd`));

// Plain JSON by default (for scripts and the iPhone Shortcut); ?stream=1 sends progress lines first.
app.post("/api/ask", async (req, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text) return void res.status(400).json({ error: "text is required" });
  const now = req.body.now && !Number.isNaN(Date.parse(req.body.now)) ? new Date(req.body.now) : new Date();
  const stream = req.query.stream === "1";
  if (stream) res.type("application/x-ndjson");
  const send = (obj: object) => res.write(JSON.stringify(obj) + "\n");
  try {
    const result = await ask(
      text,
      now,
      (message) => stream && send({ type: "progress", message }),
      (node) => stream && send({ type: "node", ...node }),
      Array.isArray(req.body.folders) ? req.body.folders.filter((f: unknown) => typeof f === "string").slice(0, 30).map((f: string) => f.slice(0, 80)) : [],
    );
    console.log(`[ask] ${JSON.stringify(result.receipt)}`);
    if (stream) {
      send({ type: "result", ...result });
      res.end();
    } else {
      res.json(result);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[ask] failed: ${message}`);
    if (stream) {
      send({ type: "error", message });
      res.end();
    } else {
      res.status(502).json({ error: message });
    }
  }
});

app.get("/api/calendar", (_req, res) => {
  res.json(loadCalendar());
});

app.post("/api/reflect", async (_req, res) => {
  try {
    res.json({ ...(await reflect(new Date())), markdown: memoryMarkdown() });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get("/api/memory", (_req, res) => {
  res.json({ lessons: readMemory(), markdown: memoryMarkdown() });
});

app.get("/api/notes", (_req, res) => {
  res.json(readIndex());
});

app.get("/api/notes/:id", (req, res) => {
  const note = readNote(req.params.id);
  if (!note) return void res.status(404).json({ error: "No such note" });
  res.json(note);
});

app.put("/api/notes/:id", (req, res) => {
  const text = typeof req.body?.text === "string" ? req.body.text.slice(0, 20000) : null;
  if (text === null) return void res.status(400).json({ error: "Send text" });
  if (!writeNoteBody(req.params.id, text)) return void res.status(404).json({ error: "No such note" });
  res.json({ ok: true });
});

app.put("/api/memory", (req, res) => {
  const md = typeof req.body?.markdown === "string" ? req.body.markdown.slice(0, 20000) : null;
  if (md === null) return void res.status(400).json({ error: "Send markdown" });
  res.json({ lessons: saveMemoryMarkdown(md), markdown: memoryMarkdown() });
});

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
app.listen(port, host, () => console.log(`Vera NYC on http://${host === "0.0.0.0" ? "localhost" : host}:${port}`));
