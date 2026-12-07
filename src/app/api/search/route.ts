import { NextRequest, NextResponse } from "next/server";
import { runWebSearch } from "@/lib/search";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`search:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many search requests. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = (await req.json()) as { query?: string; maxResults?: number };
    const query = body.query?.trim();
    if (!query) {
      return NextResponse.json(
        { error: "Search query is required." },
        { status: 400 }
      );
    }

    const maxResults = Math.min(10, Math.max(1, body.maxResults ?? 6));
    const data = await runWebSearch(query, maxResults);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Web search failed." },
      { status: 500 }
    );
  }
}
