import { NextRequest, NextResponse } from "next/server";
import { fetchPageText, isPublicHttpUrl } from "@/lib/search";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

function extractYouTubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes("youtu.be")) {
      return u.pathname.slice(1).split("/")[0] || null;
    }
    if (u.hostname.includes("youtube.com")) {
      if (u.pathname.startsWith("/shorts/")) {
        return u.pathname.split("/")[2] || null;
      }
      return u.searchParams.get("v");
    }
    return null;
  } catch {
    return null;
  }
}

async function fetchYouTubeTranscript(videoId: string): Promise<{
  title: string;
  transcript: string;
}> {
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  const res = await fetch(watchUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; NVIDIA-Chat/1.0)",
      "Accept-Language": "en-US,en;q=0.9",
    },
  });
  if (!res.ok) {
    throw new Error(`YouTube page returned HTTP ${res.status}`);
  }
  const html = await res.text();
  const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(html);
  const title =
    titleMatch?.[1]?.replace(" - YouTube", "").trim() || `YouTube (${videoId})`;

  const tracksMatch = /"captionTracks":(\[[\s\S]*?\])/.exec(html);
  if (!tracksMatch) {
    throw new Error("No captions/transcript available for this YouTube video.");
  }

  const tracks = JSON.parse(tracksMatch[1]) as Array<{
    baseUrl?: string;
    languageCode?: string;
  }>;
  const preferred =
    tracks.find((t) => t.languageCode?.startsWith("en")) || tracks[0];
  if (!preferred?.baseUrl) {
    throw new Error("No caption track URL found.");
  }

  const capRes = await fetch(preferred.baseUrl);
  if (!capRes.ok) {
    throw new Error("Failed to download YouTube caption track.");
  }
  const xml = await capRes.text();
  const lines = Array.from(xml.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)).map(
    (m) =>
      m[1]
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, " ")
        .trim()
  );

  const transcript = lines.filter(Boolean).join(" ");
  if (!transcript) {
    throw new Error("YouTube transcript was empty.");
  }
  return { title, transcript: transcript.slice(0, 50_000) };
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`fetch-url:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many URL fetch requests." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = (await req.json()) as { url?: string };
    const url = body.url?.trim();
    if (!url || !isPublicHttpUrl(url)) {
      return NextResponse.json(
        { error: "Please provide a valid public http(s) URL." },
        { status: 400 }
      );
    }

    const ytId = extractYouTubeId(url);
    if (ytId) {
      const { title, transcript } = await fetchYouTubeTranscript(ytId);
      return NextResponse.json({
        kind: "youtube",
        url,
        title,
        text: transcript,
      });
    }

    const { title, text } = await fetchPageText(url, 50_000);
    return NextResponse.json({
      kind: "webpage",
      url,
      title,
      text,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to fetch URL content.",
      },
      { status: 422 }
    );
  }
}
