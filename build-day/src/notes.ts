// Notes are Markdown files under notes/, with notes/_index.json listing them.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const NOTES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "notes");
const INDEX = join(NOTES_DIR, "_index.json");

export type NoteEntry = {
  id: string;
  title: string;
  folder: string;
  path: string;
  tags: string[];
  people: string[];
  event: string | null;
  summary: string;
  follow_ups: string[];
  created: string;
};

export type NoteInput = Omit<NoteEntry, "id" | "path" | "created"> & { original_text: string };

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "note";

// Folder names come from the model: keep at most two plain segments so a note can only land in notes/.
export function cleanFolder(folder: string): string {
  return folder.split("/").map(slug).filter(Boolean).slice(0, 2).join("/") || "inbox";
}

export function readIndex(): NoteEntry[] {
  return existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, "utf8")) : [];
}

export function folders(): string[] {
  return [...new Set(readIndex().map((n) => n.folder))].sort();
}

const yamlList = (xs: string[]) => `[${xs.map((x) => JSON.stringify(x)).join(", ")}]`;

export function saveNote(input: NoteInput, now: Date): NoteEntry {
  const folder = cleanFolder(input.folder);
  const day = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const index = readIndex();
  let id = `${day}-${slug(input.title)}`;
  for (let n = 2; index.some((e) => e.id === id); n++) id = `${day}-${slug(input.title)}-${n}`;

  const entry: NoteEntry = {
    id,
    title: input.title,
    folder,
    path: `notes/${folder}/${id}.md`,
    tags: input.tags,
    people: input.people,
    event: input.event,
    summary: input.summary,
    follow_ups: input.follow_ups,
    created: now.toISOString(),
  };
  const file = [
    "---",
    `id: ${id}`,
    `title: ${JSON.stringify(entry.title)}`,
    `folder: ${folder}`,
    `tags: ${yamlList(entry.tags)}`,
    `people: ${yamlList(entry.people)}`,
    `event: ${JSON.stringify(entry.event ?? "")}`,
    `created: ${entry.created}`,
    `follow_ups: ${yamlList(entry.follow_ups)}`,
    "---",
    input.original_text,
    "",
  ].join("\n");

  mkdirSync(join(NOTES_DIR, folder), { recursive: true });
  writeFileSync(join(NOTES_DIR, folder, `${id}.md`), file);
  writeFileSync(INDEX, JSON.stringify([...index, entry], null, 2));
  return entry;
}

export function readNote(id: string): { entry: NoteEntry; text: string } | null {
  const entry = readIndex().find((e) => e.id === id);
  if (!entry) return null;
  return { entry, text: readFileSync(join(NOTES_DIR, entry.folder, `${entry.id}.md`), "utf8") };
}

// Step one of finding a note: plain keyword search over the files, no model call.
export function keywordSearch(keywords: string[]) {
  const words = keywords.map((k) => k.trim()).filter(Boolean);
  if (!words.length) return [];
  const pattern = new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i");
  return readIndex()
    .map((entry) => ({ entry, text: readFileSync(join(NOTES_DIR, entry.folder, `${entry.id}.md`), "utf8") }))
    .filter(({ entry, text }) => pattern.test(text) || pattern.test(entry.summary))
    .map(({ entry, text }) => ({ ...entry, text: text.split("---").slice(2).join("---").trim() }));
}

// An edit from the page: keep the note's front matter, replace its body.
export function writeNoteBody(id: string, body: string): boolean {
  const entry = readIndex().find((e) => e.id === id);
  if (!entry) return false;
  const file = join(NOTES_DIR, entry.folder, `${entry.id}.md`);
  const front = readFileSync(file, "utf8").match(/^---[\s\S]*?---\s*/)?.[0] ?? "";
  writeFileSync(file, `${front}${body.trim()}\n`);
  return true;
}
