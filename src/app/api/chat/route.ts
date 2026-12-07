import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_TEXT_MODEL,
  DEFAULT_VISION_MODEL,
  NVIDIA_BASE_URL,
  getNvidiaApiKeys,
  isVisionModel,
} from "@/lib/nvidia";
import { Attachment } from "@/types/chat";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const DATA_IMAGE_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i;
const MAX_MESSAGES_PER_REQUEST = 200;
const MAX_ATTACHMENTS_PER_MESSAGE = 10;

interface IncomingMessage {
  role: "user" | "assistant" | "system";
  content: string;
  attachments?: Attachment[];
}

interface ChatRequestBody {
  messages: IncomingMessage[];
  model?: string;
  defaultVisionModel?: string;
  temperature?: number;
  topP?: number;
  maxTokens?: number;
  systemPrompt?: string;
}

type OpenAIContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

interface OpenAIMessage {
  role: "system" | "user" | "assistant";
  content: string | OpenAIContentPart[];
}

const MAX_CONTEXT_CHARS = 100_000;

function buildUserContent(
  content: string,
  attachments: Attachment[] | undefined,
  includeImages: boolean
): string | OpenAIContentPart[] {
  const fileSections: string[] = [];
  const imageParts: OpenAIContentPart[] = [];

  if (attachments?.length) {
    for (const att of attachments) {
      if (att.kind === "file" && att.text) {
        const truncationNote = att.truncated
          ? ` (truncated from ${att.originalLength.toLocaleString()} to ${att.extractedLength.toLocaleString()} chars)`
          : "";
        fileSections.push(
          `[Attached file: ${att.name}${truncationNote}]\n\`\`\`\n${att.text}\n\`\`\``
        );
      } else if (
        att.kind === "image" &&
        includeImages &&
        att.dataUrl &&
        DATA_IMAGE_RE.test(att.dataUrl)
      ) {
        imageParts.push({
          type: "image_url",
          image_url: { url: att.dataUrl },
        });
      }
    }
  }

  const combinedText = [content.trim(), ...fileSections]
    .filter(Boolean)
    .join("\n\n");

  if (imageParts.length > 0) {
    const parts: OpenAIContentPart[] = [];
    if (combinedText) {
      parts.push({ type: "text", text: combinedText });
    } else {
      parts.push({ type: "text", text: "Please analyze the attached image(s)." });
    }
    parts.push(...imageParts);
    return parts;
  }

  return combinedText || " ";
}

function estimateMessageChars(msg: OpenAIMessage): number {
  if (typeof msg.content === "string") return msg.content.length;
  return msg.content.reduce((acc, part) => {
    if (part.type === "text") return acc + part.text.length;
    return acc + 1000; // approximate token budget for image
  }, 0);
}

function trimMessagesToBudget(
  systemPrompt: string,
  messages: OpenAIMessage[],
  budgetChars: number
): OpenAIMessage[] {
  const result: OpenAIMessage[] = [];
  let remaining = budgetChars;

  const trimmedSystem = systemPrompt.trim();
  if (trimmedSystem) {
    remaining -= trimmedSystem.length;
  }

  // Always keep the most recent message, then walk backwards
  const kept: OpenAIMessage[] = [];
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    const size = estimateMessageChars(msg);
    if (kept.length === 0 || remaining - size >= 0) {
      kept.unshift(msg);
      remaining -= size;
    } else {
      break;
    }
  }

  if (trimmedSystem) {
    result.push({ role: "system", content: trimmedSystem });
  }
  result.push(...kept);
  return result;
}

async function fetchWithMultiKeyRetry(
  url: string,
  keys: string[],
  buildInit: (apiKey: string) => RequestInit,
  maxRetries = 2
): Promise<Response> {
  let keyIndex = 0;
  let attempt = 0;
  while (true) {
    const apiKey = keys[keyIndex % keys.length];
    const init = buildInit(apiKey);
    const res = await fetch(url, init);
    if (res.status === 429 && keyIndex + 1 < keys.length) {
      keyIndex += 1;
      continue;
    }
    if ((res.status === 429 || res.status === 502 || res.status === 503) && attempt < maxRetries) {
      attempt += 1;
      const retryAfter = res.headers.get("retry-after");
      const parsedWait = retryAfter ? Number(retryAfter) * 1000 : NaN;
      const backoffMs =
        Number.isFinite(parsedWait) && parsedWait > 0
          ? Math.min(parsedWait, 6000)
          : 1000 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 400);

      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, backoffMs);
        init.signal?.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(new DOMException("Aborted", "AbortError"));
          },
          { once: true }
        );
      });
      continue;
    }
    return res;
  }
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`chat:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    console.warn(`[api/chat] rate_limited ip=${ip}`);
    return NextResponse.json(
      {
        error: "Too many requests. Please wait a moment and try again.",
        code: "RATE_LIMIT",
        retryable: true,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSec) },
      }
    );
  }

  const keys = getNvidiaApiKeys();
  if (keys.length === 0) {
    return NextResponse.json(
      {
        error:
          "NVIDIA_API_KEY is not configured. Add your key to .env.local and restart the server.",
        code: "MISSING_API_KEY",
        retryable: false,
      },
      { status: 401 }
    );
  }

  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "BAD_REQUEST", retryable: false },
      { status: 400 }
    );
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return NextResponse.json(
      { error: "Messages array is required.", code: "BAD_REQUEST", retryable: false },
      { status: 400 }
    );
  }

  if (body.messages.length > MAX_MESSAGES_PER_REQUEST) {
    return NextResponse.json(
      {
        error: `Too many messages in a single request (max ${MAX_MESSAGES_PER_REQUEST}).`,
        code: "BAD_REQUEST",
        retryable: false,
      },
      { status: 400 }
    );
  }

  for (const m of body.messages) {
    if (m.attachments && m.attachments.length > MAX_ATTACHMENTS_PER_MESSAGE) {
      return NextResponse.json(
        {
          error: `Too many attachments on a single message (max ${MAX_ATTACHMENTS_PER_MESSAGE}).`,
          code: "BAD_REQUEST",
          retryable: false,
        },
        { status: 400 }
      );
    }
  }

  const hasImages = body.messages.some((m) =>
    m.attachments?.some((a) => a.kind === "image")
  );

  let modelToUse = body.model?.trim() || DEFAULT_TEXT_MODEL;
  let autoSwitchedToVision = false;

  if (hasImages && !isVisionModel(modelToUse)) {
    modelToUse = body.defaultVisionModel?.trim() || DEFAULT_VISION_MODEL;
    autoSwitchedToVision = true;
  }

  const formattedMessages: OpenAIMessage[] = body.messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m, idx, arr) => {
      // Only send images from the most recent 2 user messages to avoid 413 payload limits
      const isRecentTurn = idx >= arr.length - 3;
      return {
        role: m.role as "user" | "assistant",
        content: buildUserContent(m.content, m.attachments, hasImages && isRecentTurn),
      };
    });

  const finalMessages = trimMessagesToBudget(
    body.systemPrompt ?? "",
    formattedMessages,
    MAX_CONTEXT_CHARS
  );

  const temperature =
    typeof body.temperature === "number"
      ? Math.min(2, Math.max(0, body.temperature))
      : 0.7;
  const topP =
    typeof body.topP === "number" ? Math.min(1, Math.max(0.01, body.topP)) : 0.9;
  const maxTokens =
    typeof body.maxTokens === "number"
      ? Math.min(32768, Math.max(64, Math.round(body.maxTokens)))
      : 4096;

  const upstreamController = new AbortController();
  const timeout = setTimeout(() => upstreamController.abort(), 90_000);

  const onClientAbort = () => upstreamController.abort();
  req.signal.addEventListener("abort", onClientAbort, { once: true });

  try {
    const payloadBody = JSON.stringify({
      model: modelToUse,
      messages: finalMessages,
      temperature,
      top_p: topP,
      max_tokens: maxTokens,
      stream: true,
    });

    const upstreamRes = await fetchWithMultiKeyRetry(
      `${NVIDIA_BASE_URL}/chat/completions`,
      keys,
      (key) => ({
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: payloadBody,
        signal: upstreamController.signal,
      }),
      2
    );

    if (!upstreamRes.ok) {
      const errBody = await upstreamRes.text().catch(() => "");
      let detail = errBody;
      try {
        const parsed = JSON.parse(errBody) as {
          error?: { message?: string } | string;
          detail?: string;
          message?: string;
        };
        if (typeof parsed.error === "string") detail = parsed.error;
        else if (parsed.error?.message) detail = parsed.error.message;
        else if (parsed.detail) detail = parsed.detail;
        else if (parsed.message) detail = parsed.message;
      } catch {
        // keep raw text
      }

      if (upstreamRes.status === 401 || upstreamRes.status === 403) {
        return NextResponse.json(
          {
            error:
              "Invalid NVIDIA API key (401 Unauthorized). Check NVIDIA_API_KEY in .env.local.",
            code: "INVALID_API_KEY",
            retryable: false,
          },
          { status: 401 }
        );
      }

      if (upstreamRes.status === 404) {
        return NextResponse.json(
          {
            error: `Model "${modelToUse}" was not found or is unavailable on NVIDIA NIM.`,
            code: "MODEL_NOT_FOUND",
            retryable: false,
          },
          { status: 404 }
        );
      }

      if (upstreamRes.status === 429) {
        return NextResponse.json(
          {
            error:
              "Rate limit exceeded on NVIDIA API (429) after automatic retries. Please wait a moment and try again.",
            code: "RATE_LIMIT",
            retryable: true,
          },
          { status: 429 }
        );
      }

      return NextResponse.json(
        {
          error: detail || `NVIDIA API error (${upstreamRes.status}).`,
          code: "UPSTREAM_ERROR",
          retryable: upstreamRes.status >= 500,
        },
        { status: upstreamRes.status }
      );
    }

    if (!upstreamRes.body) {
      return NextResponse.json(
        {
          error: "NVIDIA API returned an empty response stream.",
          code: "EMPTY_STREAM",
          retryable: true,
        },
        { status: 502 }
      );
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const reader = upstreamRes.body!.getReader();
        let buffer = "";

        try {
          if (autoSwitchedToVision) {
            const metaEvent = `data: ${JSON.stringify({
              meta: { modelUsed: modelToUse, autoSwitchedToVision: true },
            })}\n\n`;
            controller.enqueue(encoder.encode(metaEvent));
          }

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              if (trimmed.startsWith("data:")) {
                controller.enqueue(encoder.encode(`${trimmed}\n\n`));
              }
            }
          }

          const remaining = buffer.trim();
          if (remaining && remaining.startsWith("data:")) {
            controller.enqueue(encoder.encode(`${remaining}\n\n`));
          }

          controller.close();
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") {
            controller.close();
            return;
          }
          const errPayload = `data: ${JSON.stringify({
            error: {
              message:
                err instanceof Error
                  ? err.message
                  : "Stream interrupted unexpectedly.",
            },
          })}\n\n`;
          controller.enqueue(encoder.encode(errPayload));
          controller.close();
        } finally {
          clearTimeout(timeout);
          req.signal.removeEventListener("abort", onClientAbort);
          reader.releaseLock();
        }
      },
      cancel() {
        upstreamController.abort();
        clearTimeout(timeout);
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Model-Used": modelToUse,
      },
    });
  } catch (err) {
    clearTimeout(timeout);
    req.signal.removeEventListener("abort", onClientAbort);

    if (err instanceof Error && err.name === "AbortError") {
      return new Response(null, { status: 499 });
    }

    return NextResponse.json(
      {
        error:
          "Network error connecting to NVIDIA API. Please check your connection and try again.",
        code: "NETWORK_ERROR",
        retryable: true,
      },
      { status: 502 }
    );
  }
}
