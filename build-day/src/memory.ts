// What Vera has learned about the person, kept in notes/MEMORY.md so anyone can read or edit it.
// Every request reads it, and every request can add to it.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { NOTES_DIR } from "./notes.js";

export type Lesson = { lesson: string; from: string; created: string; uses: number };

const FILE = join(NOTES_DIR, "MEMORY.md");
const MAX_LESSONS = 12;

export function memoryMarkdown(): string {
  return existsSync(FILE) ? readFileSync(FILE, "utf8") : "";
}

// "- lesson" starts a lesson; its indented lines say where it came from and how often it was used.
// A bullet added by hand is a lesson too.
export function readMemory(): Lesson[] {
  const out: Lesson[] = [];
  for (const line of memoryMarkdown().split("\n")) {
    const top = line.match(/^- (.+)$/);
    if (top) {
      out.push({ lesson: top[1].trim(), from: "", created: "", uses: 0 });
      continue;
    }
    const cur = out.at(-1);
    if (!cur) continue;
    const learned = line.match(/^\s+- Learned (\S+) from "(.*)"$/);
    if (learned) [cur.created, cur.from] = [learned[1], learned[2]];
    const used = line.match(/^\s+- Used in (\d+) later request/);
    if (used) cur.uses = Number(used[1]);
  }
  return out;
}

export function writeMemory(all: Lesson[]) {
  const lines = [
    "# What Vera has learned about you",
    "",
    "Vera reads this file before every request and adds to it afterwards. Edit or delete any line and Vera uses your version.",
    "",
    ...all.flatMap((l) => [
      `- ${l.lesson}`,
      ...(l.created ? [`  - Learned ${l.created} from "${l.from.replace(/"/g, "'")}"`] : []),
      `  - Used in ${l.uses} later request${l.uses === 1 ? "" : "s"}`,
    ]),
    "",
  ];
  writeFileSync(FILE, lines.join("\n"));
}

// Count a use for every lesson the run was given, add the new ones (skipping repeats), keep the newest.
export function updateMemory(used: Lesson[], learned: string[], from: string, now: Date): Lesson[] {
  const all = readMemory();
  for (const l of all) if (used.some((u) => u.lesson === l.lesson)) l.uses++;
  const known = new Set(all.map((l) => l.lesson.toLowerCase()));
  for (const raw of learned) {
    const lesson = raw.trim().replace(/\s+/g, " ").slice(0, 120);
    if (!lesson || known.has(lesson.toLowerCase())) continue;
    known.add(lesson.toLowerCase());
    all.push({ lesson, from: from.replace(/\s+/g, " ").slice(0, 120), created: now.toISOString().slice(0, 10), uses: 0 });
  }
  const kept = all.slice(-MAX_LESSONS);
  writeMemory(kept);
  return kept;
}

// An edit from the page: the person's own version of the file.
export function saveMemoryMarkdown(md: string): Lesson[] {
  writeFileSync(FILE, md.endsWith("\n") ? md : `${md}\n`);
  return readMemory();
}
