import { NextRequest, NextResponse } from "next/server";
import { extractText } from "unpdf";
import mammoth from "mammoth";
import * as XLSX from "xlsx";
import JSZip from "jszip";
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

async function extractPptxText(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(/\d+/.exec(a)?.[0] ?? 0);
      const nb = Number(/\d+/.exec(b)?.[0] ?? 0);
      return na - nb;
    });

  const sections: string[] = [];
  for (const path of slideFiles) {
    const xml = await zip.files[path].async("string");
    const texts = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map(
      (m) => m[1]
    );
    if (texts.length > 0) {
      const slideNum = /\d+/.exec(path)?.[0] ?? "?";
      sections.push(`## Slide ${slideNum}\n${texts.join(" ")}`);
    }
  }
  return sections.join("\n\n");
}

async function extractZipContents(buffer: Buffer): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files).filter((f) => !f.dir);
  const tree = entries.map((f) => `- ${f.name}`).slice(0, 300);

  const parts: string[] = [
    `## Archive File Tree (${entries.length} files)\n${tree.join("\n")}`,
  ];

  let totalChars = parts[0].length;
  for (const entry of entries) {
    if (totalChars >= MAX_EXTRACTED_CHARS) break;
    const ext = getExtension(entry.name);
    if (!TEXT_EXTENSIONS.has(ext)) continue;
    try {
      const content = await entry.async("string");
      const block = `\n\n### ${entry.name}\n\`\`\`${ext}\n${content.slice(0, 6000)}\n\`\`\``;
      parts.push(block);
      totalChars += block.length;
    } catch {
      // skip binary/unreadable entries
    }
  }
  return parts.join("");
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
      return NextResponse.json({ error: "No file provided." }, { status: 400 });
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
    } else if (ext === "xlsx" || ext === "xls") {
      const wb = XLSX.read(buffer, { type: "buffer" });
      const sheets = wb.SheetNames.map((name) => {
        const csv = XLSX.utils.sheet_to_csv(wb.Sheets[name]);
        return `## Sheet: ${name}\n${csv}`;
      });
      extracted = sheets.join("\n\n");
    } else if (ext === "pptx") {
      extracted = await extractPptxText(buffer);
    } else if (ext === "zip" || mimeType === "application/zip") {
      extracted = await extractZipContents(buffer);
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
          error: `Unsupported file type "${file.name}". Supported: PDF, DOCX, XLSX, PPTX, ZIP, TXT, MD, CSV, and code files.`,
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
      { error: "Failed to process uploaded file." },
      { status: 500 }
    );
  }
}
