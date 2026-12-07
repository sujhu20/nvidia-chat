import { Attachment, ChatSession } from "@/types/chat";

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function generateChatTitle(
  text: string,
  attachments?: Attachment[]
): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned) {
    const maxLen = 46;
    if (cleaned.length <= maxLen) return cleaned;
    const cut = cleaned.slice(0, maxLen);
    const lastSpace = cut.lastIndexOf(" ");
    return `${lastSpace > 18 ? cut.slice(0, lastSpace) : cut}…`;
  }
  if (attachments?.length) {
    return attachments[0].name.slice(0, 42);
  }
  return "New chat";
}

export interface ChatGroup {
  label: "Today" | "Yesterday" | "Previous 7 days" | "Older";
  chats: ChatSession[];
}

export function groupChatsByDate(chats: ChatSession[]): ChatGroup[] {
  if (chats.length === 0) return [];
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  const startOfLast7Days = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const today: ChatSession[] = [];
  const yesterday: ChatSession[] = [];
  const prev7: ChatSession[] = [];
  const older: ChatSession[] = [];

  for (const chat of chats) {
    const ts = chat.updatedAt;
    if (ts >= startOfToday) today.push(chat);
    else if (ts >= startOfYesterday) yesterday.push(chat);
    else if (ts >= startOfLast7Days) prev7.push(chat);
    else older.push(chat);
  }

  const groups: ChatGroup[] = [];
  if (today.length) groups.push({ label: "Today", chats: today });
  if (yesterday.length) groups.push({ label: "Yesterday", chats: yesterday });
  if (prev7.length) groups.push({ label: "Previous 7 days", chats: prev7 });
  if (older.length) groups.push({ label: "Older", chats: older });
  return groups;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = String(reader.result);
      try {
        const compressed = await compressImageDataUrl(raw, 1280, 0.82);
        resolve(compressed);
      } catch {
        resolve(raw);
      }
    };
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });
}

export function compressImageDataUrl(
  dataUrl: string,
  maxDim = 1280,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => reject(new Error("Image decode failed"));
    img.src = dataUrl;
  });
}

export function exportChatAsMarkdown(chat: ChatSession): string {
  const lines: string[] = [
    `# ${chat.title}`,
    "",
    `_Exported on ${new Date().toLocaleString()}_`,
    "",
  ];

  for (const msg of chat.messages) {
    const roleLabel = msg.role === "user" ? "User" : `Assistant${msg.model ? ` (${msg.model})` : ""}`;
    lines.push(`## ${roleLabel}`);
    lines.push("");
    if (msg.attachments?.length) {
      for (const att of msg.attachments) {
        lines.push(`- Attachment: \`${att.name}\` (${att.kind})`);
      }
      lines.push("");
    }
    lines.push(msg.content || (msg.error ? `Error: ${msg.error.message}` : ""));
    lines.push("");
  }

  return lines.join("\n");
}

export function exportChatAsJson(chat: ChatSession): string {
  return JSON.stringify(chat, null, 2);
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
