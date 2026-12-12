// Tavily Search and Extract over HTTP. Every call adds its real credit usage to the receipt.
export type Receipt = {
  searches: number;
  extracts: number;
  credits: number;
  inputTokens: number;
  outputTokens: number;
  searchPasses: number;
  started: number;
};

export type SearchResult = { title: string; url: string; content: string; score: number; published_date?: string };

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

// Each call also reports its own credits and wall-clock seconds, for the search tree.
export async function search(query: string, receipt: Receipt, includeDomains?: string[]) {
  receipt.searches++;
  const started = Date.now();
  const data = await call(
    "search",
    {
      query,
      search_depth: "basic",
      max_results: 6,
      topic: "general",
      country: "united states",
      ...(includeDomains?.length ? { include_domains: includeDomains } : {}),
    },
    receipt,
  );
  return { results: (data.results ?? []) as SearchResult[], credits: data.usage?.credits ?? 0, seconds: (Date.now() - started) / 1000 };
}

export async function extract(urls: string[], query: string, receipt: Receipt) {
  receipt.extracts++;
  const started = Date.now();
  const data = await call("extract", { urls, query, chunks_per_source: 3 }, receipt);
  return {
    credits: data.usage?.credits ?? 0,
    seconds: (Date.now() - started) / 1000,
    pages: (data.results ?? []).map((r: any) => ({ url: r.url, content: String(r.raw_content ?? "").slice(0, 6000) })),
    failed: (data.failed_results ?? []).map((f: any) => f.url ?? f),
  };
}
