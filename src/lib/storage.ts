import { ChatSession, ChatSettings, DEFAULT_SETTINGS } from "@/types/chat";

const DB_NAME = "nvidia_chatgpt_db";
const DB_VERSION = 1;
const STORE_NAME = "chats";
const SETTINGS_KEY = "nvidia_chat_settings_v1";
const CHATS_FALLBACK_KEY = "nvidia_chat_sessions_v1";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IDB open failed"));
  });
}

export async function loadChats(): Promise<ChatSession[]> {
  try {
    const db = await openDB();
    return await new Promise<ChatSession[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as ChatSession[]) ?? [];
        rows.sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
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
}

export async function saveChat(chat: ChatSession): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(chat);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(CHATS_FALLBACK_KEY);
      const existing: ChatSession[] = raw ? JSON.parse(raw) : [];
      const idx = existing.findIndex((c) => c.id === chat.id);
      if (idx >= 0) existing[idx] = chat;
      else existing.unshift(chat);
      localStorage.setItem(CHATS_FALLBACK_KEY, JSON.stringify(existing));
    } catch {
      // ignore quota errors in fallback
    }
  }
}

export async function deleteChatFromDB(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(CHATS_FALLBACK_KEY);
      if (!raw) return;
      const existing: ChatSession[] = JSON.parse(raw);
      localStorage.setItem(
        CHATS_FALLBACK_KEY,
        JSON.stringify(existing.filter((c) => c.id !== id))
      );
    } catch {
      // ignore
    }
  }
}

export function loadSettings(): ChatSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ChatSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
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
