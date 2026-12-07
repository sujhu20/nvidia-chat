export type ThemeMode = "light" | "dark" | "system";

export interface ModelInfo {
  id: string;
  name: string;
  ownedBy?: string;
  isVision: boolean;
  contextWindow?: number;
}

export interface ChatSettings {
  model: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  systemPrompt: string;
  theme: ThemeMode;
}

export const DEFAULT_SETTINGS: ChatSettings = {
  model: "meta/llama-3.1-70b-instruct",
  temperature: 0.7,
  topP: 0.9,
  maxTokens: 4096,
  systemPrompt:
    "You are a helpful, accurate, and concise AI assistant. Use Markdown formatting where appropriate.",
  theme: "system",
};

export interface ImageAttachment {
  id: string;
  kind: "image";
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string; // base64 data URL
}

export interface FileAttachment {
  id: string;
  kind: "file";
  name: string;
  mimeType: string;
  size: number;
  text: string;
  truncated: boolean;
  originalLength: number;
  extractedLength: number;
}

export type Attachment = ImageAttachment | FileAttachment;

export type FeedbackRating = "up" | "down" | null;

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  attachments?: Attachment[];
  model?: string;
  feedback?: FeedbackRating;
  error?: {
    message: string;
    code?: string;
    retryable?: boolean;
  };
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  model?: string;
}

export interface PendingAttachment {
  id: string;
  file: File;
  kind: "image" | "file";
  name: string;
  size: number;
  status: "uploading" | "ready" | "error";
  progress: number;
  error?: string;
  attachment?: Attachment;
  previewUrl?: string;
}
