import { ChatSession } from "@/types/chat";
import { downloadTextFile, exportChatAsJson, exportChatAsMarkdown } from "./chat-utils";

export async function exportAsPdf(title: string, content: string): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(title.slice(0, 80), margin, margin);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  const lines = doc.splitTextToSize(content, maxWidth) as string[];
  let y = margin + 28;
  for (const line of lines) {
    if (y > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    doc.text(line, margin, y);
    y += 15;
  }
  doc.save(`${title.replace(/[^a-z0-9-_]+/gi, "_") || "export"}.pdf`);
}

export async function exportAsDocx(title: string, content: string): Promise<void> {
  const { Document, Packer, Paragraph, HeadingLevel } = await import("docx");
  const paragraphs = [
    new Paragraph({ text: title, heading: HeadingLevel.HEADING_1 }),
    ...content.split("\n").map((line) => new Paragraph({ text: line })),
  ];
  const doc = new Document({
    sections: [{ children: paragraphs }],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${title.replace(/[^a-z0-9-_]+/gi, "_") || "export"}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportChatMarkdownFile(chat: ChatSession): void {
  downloadTextFile(
    `${chat.title.replace(/[^a-z0-9-_]+/gi, "_")}.md`,
    exportChatAsMarkdown(chat),
    "text/markdown;charset=utf-8"
  );
}

export function exportChatJsonFile(chat: ChatSession): void {
  downloadTextFile(
    `${chat.title.replace(/[^a-z0-9-_]+/gi, "_")}.json`,
    exportChatAsJson(chat),
    "application/json;charset=utf-8"
  );
}

export function createShareableLink(chat: ChatSession): string {
  const compact = {
    title: chat.title,
    messages: chat.messages.map((m) => ({
      role: m.role,
      content: m.content,
      model: m.model,
    })),
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  const encoded = btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${window.location.origin}/#share=${encoded}`;
}

export function parseShareableHash(hash: string): ChatSession | null {
  if (!hash.startsWith("#share=")) return null;
  try {
    const raw = hash.slice("#share=".length).replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(raw);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as {
      title?: string;
      messages?: Array<{ role: "user" | "assistant"; content: string; model?: string }>;
    };
    if (!Array.isArray(parsed.messages)) return null;
    const now = Date.now();
    return {
      id: `shared-${now}`,
      title: parsed.title || "Shared Chat",
      createdAt: now,
      updatedAt: now,
      messages: parsed.messages.map((m, i) => ({
        id: `shared-msg-${i}`,
        role: m.role,
        content: m.content,
        model: m.model,
        createdAt: now + i,
      })),
    };
  } catch {
    return null;
  }
}
