import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_TEXT_MODEL,
  NVIDIA_BASE_URL,
  getNvidiaApiKeys,
} from "@/lib/nvidia";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`photo-edit:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many photo edit requests." },
      { status: 429 }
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
      instruction?: string;
      model?: string;
    };
    const instruction = body.instruction?.trim();
    if (!instruction) {
      return NextResponse.json(
        { error: "Edit instruction is required." },
        { status: 400 }
      );
    }

    const res = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${keys[0]}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: body.model || DEFAULT_TEXT_MODEL,
        temperature: 0.2,
        max_tokens: 300,
        messages: [
          {
            role: "system",
            content: `You are a photo editing engine. Convert the user's natural-language photo edit request into a strict JSON object with this exact schema:
{
  "params": {
    "brightness": number (30-200, default 100),
    "contrast": number (30-200, default 100),
    "saturation": number (0-200, default 100),
    "blur": number (0-12, default 0),
    "grayscale": number (0-100, default 0),
    "sepia": number (0-100, default 0),
    "hueRotate": number (-180 to 180, default 0),
    "rotateDeg": number (0, 90, 180, or 270, default 0),
    "flipH": boolean (default false),
    "flipV": boolean (default false),
    "aspect": "free" | "1:1" | "16:9" | "9:16" | "4:3",
    "overlayText": string (default ""),
    "overlayColor": string (hex color, default "#ffffff"),
    "vignette": boolean (default false)
  },
  "summary": string (1 short sentence describing the edits applied)
}
Return ONLY valid JSON, no markdown fences.`,
          },
          { role: "user", content: instruction },
        ],
      }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Edit planner failed (${res.status}).` },
        { status: res.status }
      );
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content || "";
    const match = /\{[\s\S]*\}/.exec(raw);
    if (!match) {
      return NextResponse.json(
        { error: "Could not parse edit parameters." },
        { status: 422 }
      );
    }

    const parsed = JSON.parse(match[0]) as {
      params?: Record<string, unknown>;
      summary?: string;
    };
    return NextResponse.json({
      params: parsed.params ?? {},
      summary: parsed.summary || "Applied your requested photo edits.",
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to plan photo edit." },
      { status: 500 }
    );
  }
}
