import { NextResponse } from "next/server";
import {
  NVIDIA_BASE_URL,
  normalizeModels,
  pickDefaultTextModel,
  pickDefaultVisionModel,
} from "@/lib/nvidia";

export async function GET() {
  const apiKey = process.env.NVIDIA_API_KEY?.trim();

  if (!apiKey || apiKey === "nvapi-your-api-key-here") {
    return NextResponse.json(
      {
        error:
          "NVIDIA_API_KEY is not configured. Add your key to .env.local and restart the server.",
        code: "MISSING_API_KEY",
      },
      { status: 401 }
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(`${NVIDIA_BASE_URL}/models`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => "");
      if (res.status === 401 || res.status === 403) {
        return NextResponse.json(
          {
            error:
              "Your NVIDIA API key was rejected (401 Unauthorized). Please verify NVIDIA_API_KEY in .env.local.",
            code: "INVALID_API_KEY",
          },
          { status: 401 }
        );
      }
      if (res.status === 429) {
        return NextResponse.json(
          {
            error: "NVIDIA API rate limit reached while fetching models.",
            code: "RATE_LIMIT",
          },
          { status: 429 }
        );
      }
      return NextResponse.json(
        {
          error: `Failed to fetch models from NVIDIA API (${res.status}). ${errorText.slice(0, 200)}`,
          code: "UPSTREAM_ERROR",
        },
        { status: res.status }
      );
    }

    const json = (await res.json()) as {
      data?: Array<{ id: string; owned_by?: string }>;
    };
    const rawModels = Array.isArray(json.data) ? json.data : [];
    const models = normalizeModels(rawModels);

    return NextResponse.json({
      models,
      defaultModel: pickDefaultTextModel(models),
      defaultVisionModel: pickDefaultVisionModel(models),
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        error: isAbort
          ? "Timed out while connecting to NVIDIA API."
          : "Network error while fetching models from NVIDIA API.",
        code: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
      },
      { status: isAbort ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
