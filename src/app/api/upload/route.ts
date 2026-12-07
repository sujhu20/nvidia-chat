import { NextRequest, NextResponse } from "next/server";
import { extractText } from "unpdf";
import mammoth from "mammoth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_EXTRACTED_CHARS = 60_000;

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "csv",
  "tsv",
  "json",
  "jsonl",
  "yaml",
  "yml",
  "xml",
  "html",
  "htm",
  "css",
  "scss",
  "js",
  "jsx",
  "ts",
  "tsx",
  "mjs",
  "cjs",
  "py",
  "rb",
  "go",
  "rs",
  "java",
  "kt",
  "swift",
  "c",
  "h",
  "cpp",
  "hpp",
  "cs",
  "php",
  "sh",
  "bash",
  "zsh",
  "sql",
  "r",
  "toml",
  "ini",
  "env",
  "log",
  "gitignore",
]);

function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`upload:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    console.warn(`[api/upload] rate_limited ip=${ip}`);
    return NextResponse.json(
      { error: "Too many uploads. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "No file provided." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: `File "${file.name}" is empty.` },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        {
          error: `File "${file.name}" exceeds the 15 MB upload limit (${(
            file.size /
            (1024 * 1024)
          ).toFixed(1)} MB).`,
        },
        { status: 413 }
      );
    }

    const ext = getExtension(file.name);
    const mimeType = file.type || "application/octet-stream";
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let extracted = "";

    if (ext === "pdf" || mimeType === "application/pdf") {
      const pdfResult = await extractText(new Uint8Array(arrayBuffer), {
        mergePages: true,
      });
      extracted = pdfResult.text || "";
    } else if (
      ext === "docx" ||
      mimeType ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const docResult = await mammoth.extractRawText({ buffer });
      extracted = docResult.value || "";
    } else if (
      TEXT_EXTENSIONS.has(ext) ||
      mimeType.startsWith("text/") ||
      mimeType === "application/json" ||
      mimeType === "application/xml" ||
      mimeType === "application/javascript"
    ) {
      extracted = buffer.toString("utf-8");
    } else {
      return NextResponse.json(
        {
          error: `Unsupported file type "${file.name}". Supported: PDF, DOCX, TXT, MD, CSV, and code/text files.`,
        },
        { status: 415 }
      );
    }

    const normalized = extracted.replace(/\u0000/g, "").trim();
    if (!normalized) {
      return NextResponse.json(
        {
          error: `Could not extract readable text from "${file.name}". If it is a scanned PDF, try uploading page screenshots as images instead.`,
        },
        { status: 422 }
      );
    }

    const originalLength = normalized.length;
    const truncated = originalLength > MAX_EXTRACTED_CHARS;
    const finalText = truncated
      ? normalized.slice(0, MAX_EXTRACTED_CHARS)
      : normalized;

    return NextResponse.json({
      name: file.name,
      mimeType,
      size: file.size,
      text: finalText,
      truncated,
      originalLength,
      extractedLength: finalText.length,
    });
  } catch (err) {
    console.error(
      "[api/upload] parse_error",
      err instanceof Error ? err.name : "UnknownError"
    );
    return NextResponse.json(
      {
        error: "Failed to process uploaded file.",
      },
      { status: 500 }
    );
  }
}
