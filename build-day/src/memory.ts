// What Vera has learned about the person. Every request reads it, and every request can add to it.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { NOTES_DIR } from "./notes.js";

export type Lesson = { lesson: string; from: string; created: string; uses: number };

const FILE = join(NOTES_DIR, "_memory.json");
const MAX_LESSONS = 12;

export function readMemory(): Lesson[] {
  return existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : [];
}

// Count a use for every lesson the run was given, add the new ones (skipping repeats), keep the newest.
export function updateMemory(used: Lesson[], learned: string[], from: string, now: Date): Lesson[] {
  const all = readMemory();
  for (const l of all) if (used.some((u) => u.lesson === l.lesson)) l.uses++;
  const known = new Set(all.map((l) => l.lesson.toLowerCase()));
  for (const raw of learned) {
    const lesson = raw.trim().slice(0, 120);
    if (!lesson || known.has(lesson.toLowerCase())) continue;
    known.add(lesson.toLowerCase());
    all.push({ lesson, from: from.slice(0, 120), created: now.toISOString(), uses: 0 });
  }
  const kept = all.slice(-MAX_LESSONS);
  writeFileSync(FILE, JSON.stringify(kept, null, 2));
  return kept;
}
