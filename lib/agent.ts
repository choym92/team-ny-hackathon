import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { tavily } from "@tavily/core";
import { z } from "zod";

export type AgentEvent =
  | { type: "search"; query: string; topic: string; timeRange?: string }
  | { type: "extract"; urls: string[] }
  | { type: "sources"; results: { title: string; url: string; publishedDate?: string }[] }
  | { type: "answer"; text: string }
  | { type: "error"; message: string }
  | { type: "done"; asOf: string; toolCalls: number };

const MODEL = "claude-opus-5-5";
// Caps Tavily spend per question (basic search = 1 credit, advanced = 2).
const MAX_TOOL_CALLS = 8;

const SYSTEM = `You are a real-time assistant for people who live and work in New York City.
Your knowledge is out of date, so always use tavily_search before answering anything about current
conditions, rules, events, prices or news. Use tavily_extract when a search snippet is not enough.
Prefer official sources (nyc.gov, mta.info, weather.gov, ny.gov) and say when sources disagree.
Answer in short, practical terms. Cite every factual claim with its source URL and, when known,
its publish date. If you could not find current information, say so instead of guessing.`;

export async function runAgent(question: string, emit: (e: AgentEvent) => void) {
  const client = new Anthropic();
  const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY });
  let toolCalls = 0;

  const overBudget = () =>
    ++toolCalls > MAX_TOOL_CALLS
      ? `Tool budget of ${MAX_TOOL_CALLS} calls used up. Answer now with what you have.`
      : null;

  const search = betaZodTool({
    name: "tavily_search",
    description:
      "Search the live web. Use topic 'news' and a time_range for anything recent. " +
      "Set live=true for pages that change in place (status pages, alerts, prices).",
    inputSchema: z.object({
      query: z.string(),
      topic: z.enum(["general", "news", "finance"]).optional(),
      time_range: z.enum(["day", "week", "month", "year"]).optional(),
      include_domains: z.array(z.string()).optional(),
      live: z.boolean().optional(),
    }),
    run: async (input) => {
      const stop = overBudget();
      if (stop) return stop;
      const topic = input.topic ?? "general";
      emit({ type: "search", query: input.query, topic, timeRange: input.time_range });
      const res = await tvly.search(input.query, {
        topic,
        timeRange: input.time_range,
        includeDomains: input.include_domains,
        maxAgeHours: input.live ? 0 : undefined,
        maxResults: 6,
      });
      emit({
        type: "sources",
        results: res.results.map((r) => ({ title: r.title, url: r.url, publishedDate: r.publishedDate })),
      });
      return JSON.stringify(
        res.results.map((r) => ({
          title: r.title,
          url: r.url,
          published: r.publishedDate,
          content: r.content,
        })),
      );
    },
  });

  const extract = betaZodTool({
    name: "tavily_extract",
    description: "Read the full current text of up to 5 web pages.",
    inputSchema: z.object({
      urls: z.array(z.string()).min(1).max(5),
      query: z.string().optional().describe("What you are looking for, to rank the page chunks"),
    }),
    run: async (input) => {
      const stop = overBudget();
      if (stop) return stop;
      emit({ type: "extract", urls: input.urls });
      const res = await tvly.extract(input.urls, { query: input.query });
      return JSON.stringify({
        pages: res.results.map((r) => ({ url: r.url, content: r.rawContent.slice(0, 8000) })),
        failed: res.failedResults,
      });
    },
  });

  const asOf = new Date().toLocaleString("en-US", { timeZone: "America/New_York" });

  const runner = client.beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 16000,
    max_iterations: 12,
    output_config: { effort: "medium" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    tools: [search, extract],
    messages: [{ role: "user", content: `Current time in New York: ${asOf}.\n\n${question}` }],
  });

  let final: Anthropic.Beta.BetaMessage | undefined;
  for await (const message of runner) final = message;

  if (!final || final.stop_reason === "refusal") {
    emit({ type: "error", message: "Claude declined to answer this request." });
  } else {
    const text = final.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    emit({ type: "answer", text });
  }
  emit({ type: "done", asOf, toolCalls: Math.min(toolCalls, MAX_TOOL_CALLS) });
}
