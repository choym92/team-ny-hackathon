import { readFileSync } from "node:fs";
import { addDays, addMinutes, isDate, isTime } from "./time.ts";

export interface Entry { title: string; person: string; start: string; end: string }
export type Fit = "fits" | "conflict" | "unknown" | "past";

const file = new URL("../data/calendar.json", import.meta.url);

export function schedule(now: string): Entry[] {
  const raw = JSON.parse(readFileSync(file, "utf8")) as {
    entries: { title: string; person: string; day_offset: number; start: string; end: string }[];
  };
  return raw.entries.map((e) => {
    const day = addDays(now.slice(0, 10), e.day_offset);
    return { title: e.title, person: e.person, start: `${day}T${e.start}`, end: `${day}T${e.end}` };
  });
}

/** Start and end of an event. Without a listed end we assume two hours and say so. */
export function span(date: string, startTime: string, endTime: string) {
  if (!isDate(date) || !isTime(startTime)) return null;
  const start = `${date}T${startTime}`;
  if (!isTime(endTime)) return { start, end: addMinutes(start, 120), endAssumed: true };
  let end = `${date}T${endTime}`;
  if (end <= start) end = addMinutes(end, 1440); // runs past midnight
  return { start, end, endAssumed: false };
}

export function checkFit(
  ev: { date: string; start_time: string; end_time: string }, entries: Entry[], now: string,
): { fit: Fit; conflict?: Entry } {
  if (isDate(ev.date) && ev.date < now.slice(0, 10)) return { fit: "past" };
  const s = span(ev.date, ev.start_time, ev.end_time);
  if (!s) return { fit: "unknown" };
  if (s.end <= now) return { fit: "past" };
  const conflict = entries.find((e) => e.start < s.end && s.start < e.end);
  return conflict ? { fit: "conflict", conflict } : { fit: "fits" };
}
