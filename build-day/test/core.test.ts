import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { checkFit, schedule, span } from "../src/calendar.ts";
import { calendarLink, mapLink } from "../src/links.ts";
import { Notes } from "../src/notes.ts";
import { nowInNewYork } from "../src/time.ts";

const now = "2026-12-12T14:00";
const cal = schedule(now);
const at = (date: string, start_time: string, end_time = "") => checkFit({ date, start_time, end_time }, cal, now);

test("New York time, winter and summer", () => {
  assert.equal(nowInNewYork(new Date("2026-12-12T19:05:00Z")), "2026-12-12T14:05");
  assert.equal(nowInNewYork(new Date("2026-07-01T04:00:00Z")), "2026-07-01T00:00");
});
test("overlap names the calendar entry", () => {
  const r = at("2026-12-12", "18:30", "20:00");
  assert.equal(r.fit, "conflict");
  assert.equal(r.conflict?.title, "Coffee chat with Jordan");
});
test("back to back is not a conflict", () => assert.equal(at("2026-12-12", "19:00").fit, "fits"));
test("missing time is unknown, finished is past, in progress is not", () => {
  assert.equal(at("2026-12-12", "").fit, "unknown");
  assert.equal(at("", "19:00").fit, "unknown");
  assert.equal(at("2026-12-11", "").fit, "past");
  assert.equal(at("2026-12-12", "09:00", "11:00").fit, "past");
  assert.equal(at("2026-12-12", "13:00", "15:00").fit, "fits");
});
test("events that run past midnight", () => assert.equal(span("2026-12-12", "22:00", "01:00")?.end, "2026-12-13T01:00"));
test("links carry New York time and escape text", () => {
  const e = { title: "Jazz & Wine", date: "2026-12-12", start_time: "19:30", end_time: "", venue: "The Room", address: "1 Main St, Brooklyn", source_url: "https://example.com/a" };
  const q = new URL(calendarLink(e)!).searchParams;
  assert.equal(q.get("text"), "Jazz & Wine");
  assert.equal(q.get("dates"), "20261212T193000/20261212T213000");
  assert.equal(q.get("ctz"), "America/New_York");
  assert.equal(calendarLink({ ...e, start_time: "" }), null);
  assert.match(new URL(mapLink(e)!).searchParams.get("query")!, /Brooklyn$/);
});
test("notes keep exact words, stay in their folder, and can be found", () => {
  const root = mkdtempSync(path.join(tmpdir(), "notes-"));
  const notes = new Notes(root);
  const base = { title: "Met Riley", summary: "Met Riley", tags: ["ai"], people: ["Riley"], event: "", follow_ups: [] };
  const text = "I met Riley --- we talked about\n---\nagentic search.";
  const a = notes.save({ ...base, folder: "../../etc/Claude Events", text }, now);
  assert.equal(a.folder, "etc/claude-events");
  assert.ok(readFileSync(path.join(root, a.path), "utf8").endsWith(`${text}\n`));
  assert.equal(notes.read(a.id)?.text, text);
  const b = notes.save({ ...base, folder: "events", text: "again" }, now);
  assert.notEqual(a.id, b.id);
  assert.equal(notes.grep(["agentic"])[0]?.id, a.id);
  assert.equal(notes.grep(["pottery"]).length, 0);
  assert.equal(notes.read("../../package"), null);
});
