import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_TEXT_MODEL,
  NVIDIA_BASE_URL,
  getNvidiaApiKeys,
} from "@/lib/nvidia";
import { fetchPageText, runWebSearch } from "@/lib/search";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { WebCitation } from "@/types/chat";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`research:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many research requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const keys = getNvidiaApiKeys();
  if (keys.length === 0) {
    return NextResponse.json(
      { error: "NVIDIA_API_KEY is not configured." },
      { status: 401 }
    );
  }

  const body = (await req.json()) as {
    query?: string;
    model?: string;
    systemPrompt?: string;
  };
  const query = body.query?.trim();
  if (!query) {
    return NextResponse.json(
      { error: "Research query is required." },
      { status: 400 }
    );
  }

  const model = body.model || DEFAULT_TEXT_MODEL;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
        );
      };

      try {
        // Step 1: Plan sub-searches
        sendEvent({
          researchStep: {
            id: "plan",
            label: "Planning research sub-queries",
            status: "active",
          },
        });

        let subQueries = [
          query,
          `${query} key facts analysis`,
          `${query} recent developments 2026`,
        ];

        try {
          const planRes = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${keys[0]}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model,
              temperature: 0.3,
              max_tokens: 180,
              messages: [
                {
                  role: "system",
                  content:
                    "Generate 3 concise web search queries to thoroughly research the user's question. Return ONLY a JSON array of 3 strings.",
                },
                { role: "user", content: query },
              ],
            }),
          });
          if (planRes.ok) {
            const planJson = (await planRes.json()) as {
              choices?: Array<{ message?: { content?: string } }>;
            };
            const raw = planJson.choices?.[0]?.message?.content || "";
            const match = /\[[\s\S]*\]/.exec(raw);
            if (match) {
              const parsed = JSON.parse(match[0]) as string[];
              if (Array.isArray(parsed) && parsed.length > 0) {
                subQueries = parsed.slice(0, 3).map(String);
              }
            }
          }
        } catch {
          // keep fallback sub-queries
        }

        sendEvent({
          researchStep: {
            id: "plan",
            label: "Planned research sub-queries",
            status: "done",
            detail: subQueries.join(" · "),
          },
        });

        // Step 2: Run web searches in parallel
        sendEvent({
          researchStep: {
            id: "search",
            label: `Searching web (${subQueries.length} queries)`,
            status: "active",
          },
        });

        const searchBatches = await Promise.all(
          subQueries.map((q) => runWebSearch(q, 4))
        );

        const seenUrls = new Set<string>();
        const citations: WebCitation[] = [];
        for (const batch of searchBatches) {
          for (const item of batch.results) {
            if (!item.url || seenUrls.has(item.url)) continue;
            seenUrls.add(item.url);
            citations.push({
              ...item,
              index: citations.length + 1,
            });
            if (citations.length >= 8) break;
          }
          if (citations.length >= 8) break;
        }

        sendEvent({ citations });
        sendEvent({
          researchStep: {
            id: "search",
            label: `Found ${citations.length} unique sources`,
            status: "done",
          },
        });

        // Step 3: Read top pages
        sendEvent({
          researchStep: {
            id: "read",
            label: "Reading source pages",
            status: "active",
          },
        });

        const pageContexts: string[] = [];
        const topSources = citations.slice(0, 5);
        await Promise.all(
          topSources.map(async (src) => {
            try {
              const page = await fetchPageText(src.url, 4500);
              pageContexts.push(
                `[${src.index}] ${src.title} (${src.url})\n${page.text}`
              );
            } catch {
              pageContexts.push(
                `[${src.index}] ${src.title} (${src.url})\nSnippet: ${src.snippet}`
              );
            }
          })
        );

        for (const src of citations.slice(5)) {
          pageContexts.push(
            `[${src.index}] ${src.title} (${src.url})\nSnippet: ${src.snippet}`
          );
        }

        sendEvent({
          researchStep: {
            id: "read",
            label: `Read ${topSources.length} pages & snippets`,
            status: "done",
          },
        });

        // Step 4: Synthesize comprehensive cited report
        sendEvent({
          researchStep: {
            id: "write",
            label: "Synthesizing cited research report",
            status: "active",
          },
        });

        const reportRes = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${keys[0]}`,
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          signal: req.signal,
          body: JSON.stringify({
            model,
            temperature: 0.4,
            max_tokens: 4096,
            stream: true,
            messages: [
              {
                role: "system",
                content: `${body.systemPrompt || ""}\n\nYou are a Deep Research analyst. Write a thorough, well-structured, multi-section report answering the user's question using the provided sources. Cite facts inline with [1], [2], etc. Include an Executive Summary, Detailed Findings, Comparison/Analysis, and Key Takeaways.`,
              },
              {
                role: "user",
                content: `Research Question: ${query}\n\nCollected Sources:\n\n${pageContexts.join("\n\n---\n\n")}`,
              },
            ],
          }),
        });

        if (!reportRes.ok || !reportRes.body) {
          throw new Error(`Report generation failed (${reportRes.status}).`);
        }

        const reader = reportRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.startsWith("data:")) {
              controller.enqueue(encoder.encode(`${trimmed}\n\n`));
            }
          }
        }

        sendEvent({
          researchStep: {
            id: "write",
            label: "Research report complete",
            status: "done",
          },
        });
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (err) {
        sendEvent({
          error: {
            message:
              err instanceof Error ? err.message : "Deep research failed.",
          },
        });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
