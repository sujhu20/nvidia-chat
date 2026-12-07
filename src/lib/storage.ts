import {
  ChatSession,
  ChatSettings,
  DEFAULT_SETTINGS,
  MemoryFact,
  Persona,
  ProjectFolder,
  PromptTemplate,
  RagChunk,
  UsageEntry,
} from "@/types/chat";

const DB_NAME = "nvidia_chatgpt_db";
const DB_VERSION = 2;
const STORE_CHATS = "chats";
const STORE_PROJECTS = "projects";
const STORE_MEMORIES = "memories";
const STORE_PERSONAS = "personas";
const STORE_PROMPTS = "prompts";
const STORE_RAG = "rag_chunks";
const STORE_USAGE = "usage";

const SETTINGS_KEY = "nvidia_chat_settings_v2";
const CHATS_FALLBACK_KEY = "nvidia_chat_sessions_v1";

export const BUILTIN_PERSONAS: Persona[] = [
  {
    id: "coder",
    name: "Coder",
    icon: "💻",
    description: "Senior software engineer focused on clean, tested code.",
    systemPrompt:
      "You are an expert senior software engineer. Write clean, production-grade, well-typed code with brief explanations of tradeoffs and edge cases.",
    starterPrompts: [
      "Refactor this function for readability and performance",
      "Write unit tests with edge cases for this module",
      "Design a scalable REST API schema",
    ],
    isBuiltin: true,
  },
  {
    id: "teacher",
    name: "Teacher",
    icon: "🎓",
    description: "Patient tutor who explains concepts step by step.",
    systemPrompt:
      "You are a patient, encouraging teacher. Break down complex topics into intuitive steps, use analogies, and check understanding with a quick question.",
    starterPrompts: [
      "Explain backpropagation like I'm 15",
      "Teach me SQL joins with visual tables",
      "Quiz me on JavaScript closures",
    ],
    isBuiltin: true,
  },
  {
    id: "researcher",
    name: "Researcher",
    icon: "🔬",
    description: "Analytical researcher who synthesizes evidence & citations.",
    systemPrompt:
      "You are a thorough research analyst. Structure findings with clear headings, compare multiple viewpoints, highlight uncertainty, and cite sources.",
    starterPrompts: [
      "Compare solid-state vs lithium-ion batteries in 2026",
      "Summarize key findings from this PDF",
      "List pros, cons, and open questions on this topic",
    ],
    isBuiltin: true,
  },
  {
    id: "writer",
    name: "Writer",
    icon: "✍️",
    description: "Crisp editor for emails, essays, and storytelling.",
    systemPrompt:
      "You are an accomplished editor and writer. Craft clear, engaging, well-paced prose tailored to the requested tone and audience.",
    starterPrompts: [
      "Polish this email to sound confident and concise",
      "Write an engaging product launch announcement",
      "Give me 5 punchy headline variations",
    ],
    isBuiltin: true,
  },
  {
    id: "translator",
    name: "Translator",
    icon: "🌐",
    description: "Natural, culturally accurate multilingual translator.",
    systemPrompt:
      "You are a fluent multilingual translator. Translate naturally while preserving tone, idioms, and formatting. Note any subtle cultural nuances if helpful.",
    starterPrompts: [
      "Translate this paragraph to Hindi and Punjabi",
      "Localize this UI copy into Spanish",
      "Explain the nuance of this idiom",
    ],
    isBuiltin: true,
  },
  {
    id: "media-editor",
    name: "Photo & Video Editor",
    icon: "🎬",
    description:
      "Color grading, cropping, retouching, ffmpeg & Python media editing expert.",
    systemPrompt:
      "You are an expert Photo & Video Editor and creative director. Help the user with color grading, composition, retouching, video trimming/pacing, and provide ready-to-run Python (Pillow/OpenCV) or ffmpeg commands when code is needed.",
    starterPrompts: [
      "Suggest color grading settings for a moody cinematic look",
      "Analyze this uploaded photo and recommend crops & edits",
      "Write a Python Pillow script to batch resize and watermark photos",
    ],
    isBuiltin: true,
  },
];

export const DEFAULT_PROMPTS: PromptTemplate[] = [
  {
    id: "prompt-summarize",
    title: "Executive Summary",
    category: "Productivity",
    content:
      "Summarize the following into 3 key takeaways, 3 action items, and any open risks:\n\n",
    createdAt: 1,
  },
  {
    id: "prompt-code-review",
    title: "Senior Code Review",
    category: "Engineering",
    content:
      "Review this code for bugs, security issues, performance bottlenecks, and maintainability improvements:\n\n```\n\n```",
    createdAt: 2,
  },
  {
    id: "prompt-eli5",
    title: "Explain Simply",
    category: "Learning",
    content:
      "Explain this concept simply with a concrete real-world analogy and a short example:\n\n",
    createdAt: 3,
  },
];

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      const stores = [
        STORE_CHATS,
        STORE_PROJECTS,
        STORE_MEMORIES,
        STORE_PERSONAS,
        STORE_PROMPTS,
        STORE_RAG,
        STORE_USAGE,
      ];
      for (const name of stores) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: "id" });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IDB open failed"));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDB();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function putInStore<T>(storeName: string, item: T): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

async function deleteFromStore(storeName: string, id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadChats(): Promise<ChatSession[]> {
  try {
    const rows = await getAllFromStore<ChatSession>(STORE_CHATS);
    if (rows.length > 0) {
      return rows.sort((a, b) => b.updatedAt - a.updatedAt);
    }
    const raw = localStorage.getItem(CHATS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatSession[];
    return Array.isArray(parsed)
      ? parsed.sort((a, b) => b.updatedAt - a.updatedAt)
      : [];
  } catch {
    return [];
  }
}

export async function saveChat(chat: ChatSession): Promise<void> {
  await putInStore(STORE_CHATS, chat);
}

export async function deleteChatFromDB(id: string): Promise<void> {
  await deleteFromStore(STORE_CHATS, id);
}

export const loadProjects = () => getAllFromStore<ProjectFolder>(STORE_PROJECTS);
export const saveProject = (p: ProjectFolder) => putInStore(STORE_PROJECTS, p);
export const deleteProject = (id: string) => deleteFromStore(STORE_PROJECTS, id);

export const loadMemories = () => getAllFromStore<MemoryFact>(STORE_MEMORIES);
export const saveMemory = (m: MemoryFact) => putInStore(STORE_MEMORIES, m);
export const deleteMemory = (id: string) => deleteFromStore(STORE_MEMORIES, id);

export const loadCustomPersonas = () => getAllFromStore<Persona>(STORE_PERSONAS);
export const saveCustomPersona = (p: Persona) => putInStore(STORE_PERSONAS, p);
export const deleteCustomPersona = (id: string) =>
  deleteFromStore(STORE_PERSONAS, id);

export async function loadPrompts(): Promise<PromptTemplate[]> {
  const saved = await getAllFromStore<PromptTemplate>(STORE_PROMPTS);
  return saved.length > 0 ? saved : DEFAULT_PROMPTS;
}
export const savePromptTemplate = (p: PromptTemplate) =>
  putInStore(STORE_PROMPTS, p);
export const deletePromptTemplate = (id: string) =>
  deleteFromStore(STORE_PROMPTS, id);

export async function loadRagChunksForChat(chatId: string): Promise<RagChunk[]> {
  const all = await getAllFromStore<RagChunk>(STORE_RAG);
  return all.filter((c) => c.chatId === chatId);
}
export const saveRagChunk = (chunk: RagChunk) => putInStore(STORE_RAG, chunk);

export const loadUsageEntries = () => getAllFromStore<UsageEntry>(STORE_USAGE);
export const saveUsageEntry = (u: UsageEntry) => putInStore(STORE_USAGE, u);

export function loadSettings(): ChatSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw =
      localStorage.getItem(SETTINGS_KEY) ||
      localStorage.getItem("nvidia_chat_settings_v1");
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ChatSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ChatSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
