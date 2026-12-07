import { WebCitation } from "@/types/chat";

function getFaviconUrl(pageUrl: string): string | undefined {
  try {
    const u = new URL(pageUrl);
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(u.hostname)}&sz=32`;
  } catch {
    return undefined;
  }
}

export function isPublicHttpUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function runWebSearch(
  query: string,
  maxResults = 6
): Promise<{ results: WebCitation[]; provider: string }> {
  const tavilyKey = process.env.TAVILY_API_KEY?.trim();
  if (tavilyKey) {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: tavilyKey,
        query,
        max_results: maxResults,
        include_answer: false,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        results?: Array<{ title?: string; url?: string; content?: string }>;
      };
      const results = (data.results ?? []).slice(0, maxResults).map((r, i) => ({
        index: i + 1,
        title: r.title || r.url || "Source",
        url: r.url || "",
        snippet: r.content || "",
        favicon: r.url ? getFaviconUrl(r.url) : undefined,
      }));
      return { results, provider: "tavily" };
    }
  }

  const braveKey = process.env.BRAVE_SEARCH_API_KEY?.trim();
  if (braveKey) {
    const res = await fetch(
      `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${maxResults}`,
      {
        headers: {
          Accept: "application/json",
          "X-Subscription-Token": braveKey,
        },
      }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        web?: {
          results?: Array<{
            title?: string;
            url?: string;
            description?: string;
          }>;
        };
      };
      const results = (data.web?.results ?? [])
        .slice(0, maxResults)
        .map((r, i) => ({
          index: i + 1,
          title: r.title || r.url || "Source",
          url: r.url || "",
          snippet: r.description || "",
          favicon: r.url ? getFaviconUrl(r.url) : undefined,
        }));
      return { results, provider: "brave" };
    }
  }

  const serpKey = process.env.SERPAPI_API_KEY?.trim();
  if (serpKey) {
    const res = await fetch(
      `https://serpapi.com/search.json?q=${encodeURIComponent(query)}&num=${maxResults}&api_key=${encodeURIComponent(serpKey)}`
    );
    if (res.ok) {
      const data = (await res.json()) as {
        organic_results?: Array<{
          title?: string;
          link?: string;
          snippet?: string;
        }>;
      };
      const results = (data.organic_results ?? [])
        .slice(0, maxResults)
        .map((r, i) => ({
          index: i + 1,
          title: r.title || r.link || "Source",
          url: r.link || "",
          snippet: r.snippet || "",
          favicon: r.link ? getFaviconUrl(r.link) : undefined,
        }));
      return { results, provider: "serpapi" };
    }
  }

  // Zero-key DuckDuckGo HTML fallback
  try {
    const ddgRes = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; NVIDIA-Chat-Research/1.0)",
        },
      }
    );
    if (ddgRes.ok) {
      const html = await ddgRes.text();
      const results: WebCitation[] = [];
      const linkRegex =
        /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
      let match: RegExpExecArray | null;
      while ((match = linkRegex.exec(html)) !== null && results.length < maxResults) {
        let rawUrl = match[1];
        if (rawUrl.includes("uddg=")) {
          try {
            const parsed = new URL(`https://duckduckgo.com${rawUrl}`);
            rawUrl = parsed.searchParams.get("uddg") || rawUrl;
          } catch {
            // keep rawUrl
          }
        }
        const stripHtml = (s: string) =>
          s
            .replace(/<[^>]+>/g, " ")
            .replace(/&amp;/g, "&")
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/\s+/g, " ")
            .trim();
        const title = stripHtml(match[2]);
        const snippet = stripHtml(match[3]);
        if (rawUrl && isPublicHttpUrl(rawUrl)) {
          results.push({
            index: results.length + 1,
            title: title || rawUrl,
            url: rawUrl,
            snippet,
            favicon: getFaviconUrl(rawUrl),
          });
        }
      }
      if (results.length > 0) {
        return { results, provider: "duckduckgo" };
      }
    }
  } catch {
    // continue to wikipedia fallback
  }

  // Wikipedia fallback if DDG was rate-limited
  try {
    const wikiRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=${maxResults}`
    );
    if (wikiRes.ok) {
      const data = (await wikiRes.json()) as {
        query?: {
          search?: Array<{ title: string; pageid: number; snippet: string }>;
        };
      };
      const results = (data.query?.search ?? []).map((item, i) => {
        const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, "_"))}`;
        return {
          index: i + 1,
          title: item.title,
          url,
          snippet: item.snippet.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
          favicon: getFaviconUrl(url),
        };
      });
      return { results, provider: "wikipedia" };
    }
  } catch {
    // ignore
  }

  return { results: [], provider: "none" };
}

export async function fetchPageText(
  url: string,
  maxChars = 12_000
): Promise<{ title: string; text: string }> {
  if (!isPublicHttpUrl(url)) {
    throw new Error("Blocked non-public URL.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; NVIDIA-Chat/1.0)",
        Accept: "text/html, text/plain, application/xhtml+xml",
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const raw = await res.text();
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(raw);
    const title = titleMatch?.[1]?.replace(/\s+/g, " ").trim() || url;

    const cleaned = raw
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, " ")
      .trim();

    return {
      title,
      text: cleaned.slice(0, maxChars),
    };
  } finally {
    clearTimeout(timeout);
  }
}
