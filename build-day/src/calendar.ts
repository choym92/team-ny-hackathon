// Sample calendar (data/calendar.json). Overlaps are checked here in code, never by the model.
import { readFileSync } from "node:fs";

export type CalendarEntry = { title: string; start: string; end: string; location?: string; with?: string; email?: string };

const DEFAULT_EVENT_HOURS = 2;

export function loadCalendar(): CalendarEntry[] {
  return JSON.parse(readFileSync(new URL("../data/calendar.json", import.meta.url), "utf8"));
}

export function getSchedule(from: string, to: string): CalendarEntry[] {
  const a = Date.parse(from);
  const b = Date.parse(to);
  return loadCalendar().filter((e) => Date.parse(e.end) > a && Date.parse(e.start) < b);
}

export function eventEnd(start: string, end: string | null): number {
  return end ? Date.parse(end) : Date.parse(start) + DEFAULT_EVENT_HOURS * 3600_000;
}

export function findConflict(start: string, end: string | null): CalendarEntry | null {
  const s = Date.parse(start);
  const e = eventEnd(start, end);
  return loadCalendar().find((c) => Date.parse(c.start) < e && Date.parse(c.end) > s) ?? null;
}
