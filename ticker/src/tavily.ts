// Tavily Search and Extract over HTTP. Every call adds its real credit usage to the receipt.
export type Receipt = { searches: number; extracts: number; credits: number; inputTokens: number; outputTokens: number };

export type NewsResult = { title: string; url: string; content: string; published_date?: string };

export const newReceipt = (): Receipt => ({ searches: 0, extracts: 0, credits: 0, inputTokens: 0, outputTokens: 0 });

const API = "https://api.tavily.com";

async function call(path: string, body: object, receipt: Receipt): Promise<any> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${API}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.TAVILY_API_KEY}` },
        body: JSON.stringify({ ...body, include_usage: true }),
        signal: AbortSignal.timeout(25_000),
      });
      if (!res.ok) throw new Error(`Tavily ${path} returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = await res.json();
      receipt.credits += data.usage?.credits ?? 0;
      return data;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

export async function searchNews(
  query: string,
  receipt: Receipt,
  opts: { timeRange?: "day" | "week" | "month"; maxResults?: number; topic?: "news" | "general" } = {},
): Promise<NewsResult[]> {
  receipt.searches++;
  const data = await call(
    "search",
    {
      query,
      topic: opts.topic ?? "news",
      time_range: opts.timeRange ?? "week",
      search_depth: "basic",
      max_results: opts.maxResults ?? 8,
    },
    receipt,
  );
  return data.results ?? [];
}

export async function extract(urls: string[], query: string, receipt: Receipt) {
  receipt.extracts++;
  const data = await call("extract", { urls, query, chunks_per_source: 3 }, receipt);
  return {
    pages: (data.results ?? []).map((r: any) => ({ url: r.url, content: String(r.raw_content ?? "").slice(0, 6000) })),
    failed: (data.failed_results ?? []).map((f: any) => f.url ?? f),
  };
}
