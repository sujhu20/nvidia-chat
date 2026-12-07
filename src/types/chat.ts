export type ThemeMode = "light" | "dark" | "amoled" | "system";
export type AccentColor = "nvidia" | "blue" | "violet";
export type FontSize = "sm" | "md" | "lg";
export type ChatWidth = "compact" | "standard" | "wide";
export type UILanguage = "en" | "hi" | "pa";

export interface ModelInfo {
  id: string;
  name: string;
  ownedBy?: string;
  isVision: boolean;
  isReasoning?: boolean;
  contextWindow?: number;
}

export interface ChatSettings {
  model: string;
  temperature: number;
  topP: number;
  maxTokens: number;
  systemPrompt: string;
  theme: ThemeMode;
  accent: AccentColor;
  fontSize: FontSize;
  chatWidth: ChatWidth;
  language: UILanguage;
  memoryEnabled: boolean;
  ttsSpeed: number;
}

export const DEFAULT_SETTINGS: ChatSettings = {
  model: "nvidia/nemotron-3.5-bolt-e4b",
  temperature: 0.7,
  topP: 0.9,
  maxTokens: 4096,
  systemPrompt:
    "You are a helpful, accurate, and concise AI assistant. Use Markdown formatting where appropriate.",
  theme: "system",
  accent: "nvidia",
  fontSize: "md",
  chatWidth: "standard",
  language: "en",
  memoryEnabled: true,
  ttsSpeed: 1.0,
};

export interface ImageAttachment {
  id: string;
  kind: "image";
  name: string;
  mimeType: string;
  size: number;
  dataUrl: string;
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

export interface WebCitation {
  index: number;
  title: string;
  url: string;
  snippet: string;
  favicon?: string;
}

export interface RagCitation {
  fileName: string;
  section: string;
  score: number;
  excerpt: string;
}

export interface ResearchStep {
  id: string;
  label: string;
  status: "pending" | "active" | "done" | "error";
  detail?: string;
}

export interface MessageMetrics {
  tokens: number;
  latencyMs: number;
}

export interface MessageVersion {
  content: string;
  reasoning?: string;
  model?: string;
  createdAt: number;
  citations?: WebCitation[];
  ragCitations?: RagCitation[];
  researchSteps?: ResearchStep[];
  generatedImages?: string[];
  metrics?: MessageMetrics;
  error?: {
    message: string;
    code?: string;
    retryable?: boolean;
  };
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  createdAt: number;
  attachments?: Attachment[];
  model?: string;
  feedback?: FeedbackRating;
  citations?: WebCitation[];
  ragCitations?: RagCitation[];
  researchSteps?: ResearchStep[];
  generatedImages?: string[];
  metrics?: MessageMetrics;
  versions?: MessageVersion[];
  activeVersionIndex?: number;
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
  pinned?: boolean;
  projectId?: string | null;
  personaId?: string | null;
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

export interface ProjectFolder {
  id: string;
  name: string;
  instructions: string;
  files: FileAttachment[];
  createdAt: number;
}

export interface MemoryFact {
  id: string;
  fact: string;
  createdAt: number;
}

export interface Persona {
  id: string;
  name: string;
  icon: string;
  description: string;
  systemPrompt: string;
  starterPrompts: string[];
  isBuiltin?: boolean;
}

export interface PromptTemplate {
  id: string;
  title: string;
  category: string;
  content: string;
  createdAt: number;
}

export interface RagChunk {
  id: string;
  chatId: string;
  fileName: string;
  section: string;
  text: string;
  embedding: number[];
}

export interface CanvasVersion {
  id: string;
  content: string;
  createdAt: number;
  label: string;
}

export interface CanvasArtifact {
  id: string;
  title: string;
  language: string;
  content: string;
  versions: CanvasVersion[];
  updatedAt: number;
}

export interface UsageEntry {
  id: string;
  model: string;
  tokens: number;
  latencyMs: number;
  timestamp: number;
}

export type ChatMode = "standard" | "search" | "research" | "reasoning" | "compare";
