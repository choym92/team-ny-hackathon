// The self-improvement pass: Vera rereads every note and MEMORY.md, then rewrites what it has learned.
import Anthropic from "@anthropic-ai/sdk";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { readIndex, readNote } from "./notes.js";
import { memoryMarkdown, readMemory, writeMemory, type Lesson } from "./memory.js";

const MODEL = process.env.VERA_MODEL ?? "claude-opus-5-5";

const Reflection = z.object({
  lessons: z
    .array(
      z.object({
        lesson: z.string().describe("Under 100 characters, about the person: an interest, a habit, a preference, or a follow-up they still owe someone"),
        notes: z.array(z.string()).describe("File names of the notes that support it; empty if it comes only from the old list"),
      }),
    )
    .describe("3 to 8 lessons, most useful first"),
  summary: z.string().describe("One plain sentence telling the person what changed and why"),
});

const SYSTEM =
  "You keep the memory file of Vera, an assistant that finds local events in New York and files the person's notes. " +
  "Rewrite the list of lessons so the next search is better: merge repeats, keep what still holds, drop what the notes contradict, " +
  "and add lasting things the notes show (interests, people to follow up with). Use only what the notes and the list say.";

export type ReflectResult = { before: string[]; lessons: Lesson[]; added: string[]; summary: string; seconds: number; notes: number };

export async function reflect(now: Date): Promise<ReflectResult> {
  const started = Date.now();
  const before = readMemory();
  const notes = readIndex();
  const prompt = [
    "Current MEMORY.md:",
    memoryMarkdown() || "(empty)",
    "",
    `All notes (${notes.length}):`,
    ...notes.map((n) => {
      const text = readNote(n.id)?.text.replace(/^---[\s\S]*?---\s*/, "").slice(0, 600) ?? n.summary;
      return `## ${n.path.split("/").at(-1)} (folder ${n.folder}; people: ${n.people.join(", ") || "none"}; follow-ups: ${n.follow_ups.join("; ") || "none"})\n${text}`;
    }),
  ].join("\n");

  const out = process.env.ANTHROPIC_API_KEY ? await viaApi(prompt) : await viaLocalClaude(prompt);
  const old = new Map(before.map((l) => [l.lesson.toLowerCase(), l]));
  const day = now.toISOString().slice(0, 10);
  const lessons: Lesson[] = out.lessons.slice(0, 12).map((l) => {
    const lesson = l.lesson.trim().replace(/\s+/g, " ").slice(0, 120);
    return old.get(lesson.toLowerCase()) ?? { lesson, from: l.notes.length ? `notes: ${l.notes.join(", ")}` : "reflection", created: day, uses: 0 };
  });
  writeMemory(lessons);
  return {
    before: before.map((l) => l.lesson),
    lessons,
    added: lessons.filter((l) => !old.has(l.lesson.toLowerCase())).map((l) => l.lesson),
    summary: out.summary,
    seconds: Math.round((Date.now() - started) / 100) / 10,
    notes: notes.length,
  };
}

async function viaApi(prompt: string) {
  const client = new Anthropic();
  const message = await client.messages.parse({
    model: MODEL,
    max_tokens: 8000,
    system: SYSTEM,
    output_config: { effort: "medium", format: zodOutputFormat(Reflection) },
    messages: [{ role: "user", content: prompt }],
  });
  if (!message.parsed_output) throw new Error("Claude returned no reflection.");
  return message.parsed_output;
}

async function viaLocalClaude(prompt: string) {
  const env = { ...process.env } as Record<string, string>;
  delete env.ANTHROPIC_API_KEY;
  const { $schema, ...schema } = z.toJSONSchema(Reflection) as Record<string, unknown>;
  for await (const message of query({
    prompt,
    options: { systemPrompt: SYSTEM, model: MODEL, effort: "medium", tools: [], outputFormat: { type: "json_schema", schema }, maxTurns: 3, settingSources: [], persistSession: false, env },
  })) {
    if (message.type !== "result") continue;
    if (message.subtype !== "success") throw new Error(`Local Claude stopped: ${message.subtype}`);
    return Reflection.parse(message.structured_output ?? JSON.parse(message.result));
  }
  throw new Error("Local Claude returned no result.");
}
