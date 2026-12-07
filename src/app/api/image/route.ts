import { NextRequest, NextResponse } from "next/server";
import { getNvidiaApiKeys } from "@/lib/nvidia";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const IMAGE_ENDPOINTS = [
  "https://ai.api.nvidia.com/v1/genai/black-forest-labs/flux.1-schnell",
  "https://ai.api.nvidia.com/v1/genai/stabilityai/stable-diffusion-xl",
];

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`image:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many image generation requests." },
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
    const body = (await req.json()) as { prompt?: string };
    const prompt = body.prompt?.trim();
    if (!prompt) {
      return NextResponse.json(
        { error: "Image prompt is required." },
        { status: 400 }
      );
    }

    for (const endpoint of IMAGE_ENDPOINTS) {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${keys[0]}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          prompt,
          width: 1024,
          height: 1024,
          steps: endpoint.includes("flux") ? 4 : 25,
        }),
      });

      if (res.ok) {
        const json = (await res.json()) as {
          artifacts?: Array<{ base64?: string }>;
          image?: string;
        };
        const b64 = json.artifacts?.[0]?.base64 || json.image;
        if (b64) {
          return NextResponse.json({
            imageUrl: `data:image/png;base64,${b64}`,
            model: endpoint.split("/").slice(-2).join("/"),
          });
        }
      }
    }

    return NextResponse.json(
      {
        error:
          "Image generation (FLUX / SDXL) is not enabled or unavailable on your current NVIDIA NIM API key.",
      },
      { status: 502 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to generate image." },
      { status: 500 }
    );
  }
}
