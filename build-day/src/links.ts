// Prefilled Google links. Nothing is sent or saved; the user opens and confirms each one.
const gcalTime = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function calendarLink(title: string, start: string, endMs: number, location: string, details: string): string {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${gcalTime(start)}/${gcalTime(new Date(endMs).toISOString())}`,
    ctz: "America/New_York",
    location,
    details,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

export function mapLink(place: string): string {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: place })}`;
}

export function gmailLink(to: string, subject: string, body: string): string {
  return `https://mail.google.com/mail/?${new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body })}`;
}
