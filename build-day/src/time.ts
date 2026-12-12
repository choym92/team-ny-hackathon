// All times are New York wall-clock strings ("YYYY-MM-DDTHH:MM"), so they compare as plain text.
const TZ = "America/New_York";

export function nowInNewYork(at = new Date()): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(at).map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

const asUtc = (local: string) => new Date(`${local}:00Z`);
const toLocal = (d: Date) => d.toISOString().slice(0, 16);

export const addMinutes = (local: string, min: number) =>
  toLocal(new Date(asUtc(local).getTime() + min * 60_000));
export const addDays = (date: string, days: number) =>
  addMinutes(`${date}T12:00`, days * 1440).slice(0, 10);

export const isDate = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);
export const isTime = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

export const longDate = (date: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", year: "numeric" })
    .format(new Date(`${date}T12:00:00Z`));
