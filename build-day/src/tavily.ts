export interface Page { url: string; title: string; text: string; published?: string }
export interface Spend { searches: number; pages: number; credits: number }

async function call(path: string, body: unknown): Promise<any> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new Error("TAVILY_API_KEY is not set");
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`https://api.tavily.com/${path}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) return await res.json();
      const retry = res.status === 429 || res.status >= 500;
      const err = new Error(`Tavily ${path} returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
      if (!retry) throw Object.assign(err, { final: true });
      throw err;
    } catch (e) {
      if (attempt >= 1 || (e as any).final) throw e;
    }
  }
}

export async function search(query: string, spend: Spend): Promise<Page[]> {
  const r = await call("search", {
    query, search_depth: "basic", max_results: 7, topic: "general", country: "united states",
    include_published_date: true, include_usage: true,
  });
  spend.searches++;
  spend.credits += r.usage?.credits ?? 0;
  return (r.results ?? []).map((x: any) => ({
    url: x.url, title: x.title ?? "", text: x.content ?? "", published: x.published_date ?? undefined,
  }));
}

export async function extract(urls: string[], spend: Spend): Promise<Page[]> {
  const r = await call("extract", { urls, extract_depth: "basic", format: "markdown", include_usage: true });
  const ok = r.results ?? [];
  spend.pages += ok.length;
  spend.credits += r.usage?.credits ?? 0;
  return ok.map((x: any) => ({ url: x.url, title: x.title ?? "", text: String(x.raw_content ?? "").slice(0, 7000) }));
}
