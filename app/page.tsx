"use client";

import { useState } from "react";
import type { AgentEvent } from "@/lib/agent";

export default function Home() {
  const [question, setQuestion] = useState("");
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [loading, setLoading] = useState(false);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || loading) return;
    setEvents([]);
    setLoading(true);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      if (!res.body) throw new Error(`Request failed (${res.status})`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        const parsed = lines.filter(Boolean).map((l) => JSON.parse(l) as AgentEvent);
        setEvents((prev) => [...prev, ...parsed]);
      }
    } catch (err) {
      setEvents((prev) => [...prev, { type: "error", message: String(err) }]);
    } finally {
      setLoading(false);
    }
  }

  const answer = events.find((e) => e.type === "answer");
  const done = events.find((e) => e.type === "done");
  const errors = events.filter((e) => e.type === "error");
  const activity = events.filter((e) => e.type === "search" || e.type === "extract");
  const sources = events.flatMap((e) => (e.type === "sources" ? e.results : []));

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
      <h1 className="text-2xl font-semibold">Team NY</h1>
      <p className="mt-1 text-sm text-zinc-500">Live answers about New York, from Claude + Tavily.</p>

      <form onSubmit={ask} className="mt-6 flex gap-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. Is alternate side parking suspended tomorrow?"
          className="flex-1 rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <button
          disabled={loading}
          className="rounded-md bg-zinc-900 px-4 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black"
        >
          {loading ? "Searching…" : "Ask"}
        </button>
      </form>

      {activity.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-medium text-zinc-500">Live research</h2>
          <ul className="mt-2 space-y-1 font-mono text-xs">
            {activity.map((e, i) => (
              <li key={i}>
                {e.type === "search"
                  ? `search · ${e.topic}${e.timeRange ? ` · ${e.timeRange}` : ""} · "${e.query}"`
                  : `extract · ${e.urls.join(", ")}`}
              </li>
            ))}
          </ul>
        </section>
      )}

      {errors.map((e, i) => (
        <p key={i} className="mt-6 text-sm text-red-600">
          {e.message}
        </p>
      ))}

      {answer && (
        <section className="mt-6">
          <h2 className="text-sm font-medium text-zinc-500">
            Answer{done ? ` · as of ${done.asOf} · ${done.toolCalls} Tavily calls` : ""}
          </h2>
          <div className="mt-2 whitespace-pre-wrap leading-relaxed">{answer.text}</div>
        </section>
      )}

      {sources.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-medium text-zinc-500">Sources found</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {sources.map((s, i) => (
              <li key={i}>
                <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                  {s.title || s.url}
                </a>
                {s.publishedDate && <span className="text-zinc-500"> · {s.publishedDate}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
