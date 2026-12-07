import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_EMBEDDING_MODEL,
  NVIDIA_BASE_URL,
  getNvidiaApiKeys,
} from "@/lib/nvidia";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`embed:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many embedding requests." },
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

  try {
    const body = (await req.json()) as {
      texts?: string[];
      inputType?: "query" | "passage";
      model?: string;
    };

    if (!Array.isArray(body.texts) || body.texts.length === 0) {
      return NextResponse.json(
        { error: "texts array is required." },
        { status: 400 }
      );
    }

    const texts = body.texts.slice(0, 64).map((t) => String(t).slice(0, 4000));
    const model = body.model || DEFAULT_EMBEDDING_MODEL;

    const res = await fetch(`${NVIDIA_BASE_URL}/embeddings`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${keys[0]}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: texts,
        encoding_format: "float",
        input_type: body.inputType || "passage",
        truncate: "END",
      }),
    });

    if (!res.ok) {
      // Fallback to embed-qa-4 if nemotron-3.5-embed-1b isn't supported for this input
      const fallbackRes = await fetch(`${NVIDIA_BASE_URL}/embeddings`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${keys[0]}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "nvidia/nv-embedqa-mistral-7b-v2",
          input: texts,
          encoding_format: "float",
          input_type: body.inputType || "passage",
          truncate: "END",
        }),
      });
      if (!fallbackRes.ok) {
        return NextResponse.json(
          { error: `Embedding API failed (${res.status}).` },
          { status: res.status }
        );
      }
      const fbJson = (await fallbackRes.json()) as {
        data?: Array<{ embedding: number[] }>;
      };
      return NextResponse.json({
        embeddings: (fbJson.data ?? []).map((d) => d.embedding),
        model: "nvidia/nv-embedqa-mistral-7b-v2",
      });
    }

    const json = (await res.json()) as {
      data?: Array<{ embedding: number[] }>;
    };

    return NextResponse.json({
      embeddings: (json.data ?? []).map((d) => d.embedding),
      model,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to generate embeddings." },
      { status: 500 }
    );
  }
}
