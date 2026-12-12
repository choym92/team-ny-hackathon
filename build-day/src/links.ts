import { span } from "./calendar.ts";

export interface PlanEvent {
  title: string; date: string; start_time: string; end_time: string;
  venue: string; address: string; source_url: string;
}
const stamp = (t: string) => `${t.replace(/[-:]/g, "")}00`;
const place = (e: PlanEvent) => [e.venue, e.address].filter(Boolean).join(", ");

export function calendarLink(e: PlanEvent): string | null {
  const s = span(e.date, e.start_time, e.end_time);
  if (!s) return null;
  const q = new URLSearchParams({
    action: "TEMPLATE", text: e.title, dates: `${stamp(s.start)}/${stamp(s.end)}`,
    ctz: "America/New_York", location: place(e),
    details: `${s.endAssumed ? "End time not listed, so two hours is assumed.\n" : ""}Source: ${e.source_url}`,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
export function mapLink(e: PlanEvent): string | null {
  const p = place(e);
  if (!p) return null;
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: /new york|brooklyn|queens|bronx|staten|\bNY\b/i.test(p) ? p : `${p}, New York, NY` })}`;
}
