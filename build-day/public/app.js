const $ = (id) => document.getElementById(id);
// Page and note text is always inserted as text, never as HTML.
function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return n;
}
const link = (text, href, cls = "") => {
  const ok = /^https?:\/\//i.test(href);
  return ok ? el("a", { textContent: text, href, className: cls, target: "_blank", rel: "noopener noreferrer" }) : null;
};
const day = (d, o) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...o }).format(new Date(`${d}T12:00:00Z`));
const clock = (t) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
};
const count = (n, one) => `${n.toLocaleString()} ${one}${n === 1 ? "" : "s"}`;

const examples = [
  "What AI or tech events are happening in Manhattan tonight?",
  "Free things to do in Brooklyn tomorrow",
  "Any community board meetings this week?",
];
for (const t of examples) $("examples").append(el("button", { type: "button", textContent: t, onclick: () => { $("text").value = t; $("ask").requestSubmit(); } }));

$("text").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("ask").requestSubmit(); }
});

$("ask").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("text").value.trim();
  if (!text || $("go").disabled) return;
  $("go").disabled = true;
  $("examples").hidden = true;
  $("answer").hidden = true;
  $("progress").replaceChildren();
  $("progress").hidden = false;
  try {
    const res = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    if (!res.ok) throw new Error((await res.json()).error);
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "", finished = false;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines.filter(Boolean)) {
        const m = JSON.parse(line);
        if (m.type === "progress") $("progress").append(el("div", { textContent: m.message }));
        else { finished = true; m.type === "error" ? showError(m.message) : show(m); }
      }
    }
    if (!finished) showError("The connection dropped. Try again.");
  } catch (err) {
    showError(err instanceof TypeError ? "Can't reach the app. Is the server running?" : err.message);
  }
  $("progress").hidden = true;
  $("go").disabled = false;
  $("text").select();
});

function showError(message) {
  $("reply").textContent = message;
  $("events").replaceChildren(); $("note").replaceChildren(); $("receipt").textContent = "";
  $("answer").hidden = false;
}

function show(r) {
  $("reply").textContent = r.reply;
  $("events").replaceChildren(...r.events.map(card));
  $("note").replaceChildren();
  if (r.note) {
    $("note").append(el("div", { className: "saved" },
      el("strong", { textContent: r.note.title }),
      el("div", { className: "small", textContent: `notes/${r.note.path}` }),
      r.note.follow_ups.length ? el("div", { textContent: `Follow up: ${r.note.follow_ups.join("; ")}` }) : null));
    loadNotes();
  }
  const c = r.receipt;
  const tavily = c.searches ? `Tavily: ${count(c.searches, "live search").replace("searchs", "searches")}, ${c.pages ? `${count(c.pages, "page")} read, ` : ""}${count(c.credits, "credit")}. ` : "No web search needed. ";
  $("receipt").textContent = `${tavily}Claude: ${count(c.tokens, "token")}. ${c.seconds} seconds.`;
  $("answer").hidden = false;
}

function card(ev) {
  const fits = { fits: "Fits your calendar", conflict: `Conflicts with ${ev.conflict_with}`, unknown: "Time not confirmed" };
  const when = ev.date
    ? el("div", { className: "when" }, `${day(ev.date, { weekday: "short" })}, ${day(ev.date, { month: "short" })}`, el("b", { textContent: day(ev.date, { day: "numeric" }) }),
        el("span", { textContent: ev.start_time ? clock(ev.start_time) : "" }))
    : el("div", { className: "when" }, el("span", { textContent: "Date not confirmed" }));
  const where = [ev.venue || "Venue not confirmed", ev.address, ev.neighborhood, ev.price].filter(Boolean).join(" · ");
  const go = el("button", { type: "button", className: "main", textContent: "Plan it" });
  const box = el("article", { className: "event" }, when, el("div", {},
    el("h3", { textContent: ev.title }), el("p", { className: "where", textContent: where }), el("p", { textContent: ev.why }),
    el("p", { className: `fit ${ev.fit}`, textContent: fits[ev.fit] }),
    ev.end_assumed ? el("p", { className: "small", textContent: "End time not listed, so two hours is assumed." }) : null,
    ev.date_checked ? null : el("p", { className: "small", textContent: "Check the date and time on the source page." }),
    el("div", { className: "row" }, go, link(`Source: ${new URL(ev.source_url).hostname.replace(/^www\./, "")}`, ev.source_url))));
  go.onclick = async () => {
    go.disabled = true; go.textContent = "Planning";
    try {
      const res = await fetch("/api/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ev) });
      const p = await res.json();
      if (!res.ok) throw new Error(p.error);
      box.append(planBox(p)); go.hidden = true;
    } catch (err) {
      go.disabled = false; go.textContent = "Try again";
      box.querySelector(".plan-error")?.remove();
      box.append(el("p", { className: "plan alert plan-error", textContent: err.message }));
    }
  };
  return box;
}

function planBox(p) {
  const subject = el("input", { value: p.draft.subject, ariaLabel: "Subject" });
  const body = el("textarea", { value: p.draft.body, rows: 5, ariaLabel: "Message" });
  const open = el("button", { type: "button", className: "main", textContent: "Open in Gmail" });
  open.onclick = () => window.open(`https://mail.google.com/mail/?${new URLSearchParams({ view: "cm", fs: "1", su: subject.value, body: body.value })}`, "_blank", "noopener");
  return el("div", { className: "plan" },
    el("div", { className: "row" },
      p.calendar ? link("Add to calendar", p.calendar, "quiet") : el("span", { className: "small", textContent: "No calendar link until the time is confirmed." }),
      p.map ? link("Directions", p.map, "quiet") : null),
    el("h4", { textContent: p.reschedules ? `Move ${p.reschedules}` : "Invite a friend" }), subject, body,
    el("div", { className: "row" }, open, el("span", { className: "small", textContent: "Nothing is sent until you send it." })));
}

async function loadNotes() {
  const list = await (await fetch("/api/notes")).json();
  const groups = Object.groupBy(list, (n) => n.folder);
  $("notes").replaceChildren(...(list.length ? Object.entries(groups).sort().map(([folder, ns]) => el("div", {},
    el("p", { className: "folder", textContent: folder }),
    ...ns.map((n) => el("button", { type: "button", className: "notelink", textContent: n.title, onclick: () => openNote(n.id) }))))
    : [el("p", { className: "small", textContent: "Tell Vera something to remember and it files itself here." })]));
}
async function openNote(id) {
  const n = await (await fetch(`/api/notes/${encodeURIComponent(id)}`)).json();
  $("reader-body").replaceChildren(
    el("h3", { textContent: n.title }), el("p", { className: "small", textContent: `notes/${n.path}` }),
    el("p", { className: "words", textContent: n.text }),
    n.people.length ? el("p", { className: "small", textContent: `People: ${n.people.join(", ")}` }) : "",
    n.follow_ups.length ? el("p", { className: "small", textContent: `Follow up: ${n.follow_ups.join("; ")}` }) : "",
    el("p", { className: "small", textContent: `Tags: ${n.tags.join(", ")}` }), el("br"));
  $("reader").showModal();
}
(async () => {
  const s = await (await fetch("/api/status")).json();
  const missing = [!s.claude && "ANTHROPIC_API_KEY", !s.tavily && "TAVILY_API_KEY"].filter(Boolean);
  if (missing.length) { $("setup").textContent = `Add ${missing.join(" and ")} to the .env file, then refresh this page.`; $("setup").hidden = false; }
  $("calendar").replaceChildren(...s.calendar.map((e) => el("li", {}, e.title,
    el("span", { textContent: `${day(e.start.slice(0, 10), { weekday: "short", month: "short", day: "numeric" })}, ${clock(e.start.slice(11))} to ${clock(e.end.slice(11))}` }))));
  loadNotes();
})();
