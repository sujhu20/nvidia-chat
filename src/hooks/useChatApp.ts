"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Attachment,
  ChatMessage,
  ChatSession,
  ChatSettings,
  DEFAULT_SETTINGS,
  FeedbackRating,
  ModelInfo,
} from "@/types/chat";
import {
  deleteChatFromDB,
  loadChats,
  loadSettings,
  saveChat,
  saveSettings,
} from "@/lib/storage";
import { generateChatTitle, generateId } from "@/lib/chat-utils";

const FALLBACK_MODELS: ModelInfo[] = [
  {
    id: "meta/llama-3.1-70b-instruct",
    name: "Llama 3.1 70B Instruct",
    isVision: false,
  },
  {
    id: "meta/llama-3.3-70b-instruct",
    name: "Llama 3.3 70B Instruct",
    isVision: false,
  },
  {
    id: "nvidia/llama-3.1-nemotron-70b-instruct",
    name: "Llama 3.1 Nemotron 70B Instruct",
    isVision: false,
  },
  {
    id: "meta/llama-3.2-90b-vision-instruct",
    name: "Llama 3.2 90B Vision Instruct",
    isVision: true,
  },
  {
    id: "meta/llama-3.2-11b-vision-instruct",
    name: "Llama 3.2 11B Vision Instruct",
    isVision: true,
  },
];

export function useChatApp() {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [settings, setSettings] = useState<ChatSettings>(DEFAULT_SETTINGS);
  const [isHydrated, setIsHydrated] = useState(false);

  const [models, setModels] = useState<ModelInfo[]>(FALLBACK_MODELS);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [defaultVisionModel, setDefaultVisionModel] = useState(
    "meta/llama-3.2-90b-vision-instruct"
  );

  const [streamingChatIds, setStreamingChatIds] = useState<string[]>([]);

  const chatsRef = useRef<ChatSession[]>(chats);
  const settingsRef = useRef<ChatSettings>(settings);

  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const streamingSetRef = useRef<Set<string>>(new Set());

  const applyTheme = useCallback((theme: ChatSettings["theme"]) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = theme === "dark" || (theme === "system" && prefersDark);
    root.classList.toggle("dark", isDark);
  }, []);

  const refreshModels = useCallback(async () => {
    setModelsLoading(true);
    setModelsError(null);
    try {
      const res = await fetch("/api/models", { cache: "no-store" });
      const data = (await res.json()) as {
        models?: ModelInfo[];
        defaultModel?: string;
        defaultVisionModel?: string;
        error?: string;
      };

      if (!res.ok) {
        setModelsError(data.error || "Failed to load models.");
        return;
      }

      if (Array.isArray(data.models) && data.models.length > 0) {
        setModels(data.models);
        if (data.defaultVisionModel) {
          setDefaultVisionModel(data.defaultVisionModel);
        }
        // If current model isn't in the fetched list, select the defaultModel
        setSettings((prev) => {
          const exists = data.models!.some((m) => m.id === prev.model);
          if (!exists && data.defaultModel) {
            const next = { ...prev, model: data.defaultModel };
            saveSettings(next);
            return next;
          }
          return prev;
        });
      }
    } catch {
      setModelsError("Could not reach /api/models.");
    } finally {
      setModelsLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const loadedSettings = loadSettings();
    applyTheme(loadedSettings.theme);

    Promise.all([Promise.resolve(loadedSettings), loadChats()]).then(
      ([initialSettings, loadedChats]) => {
        if (!mounted) return;
        setSettings(initialSettings);
        setChats(loadedChats);
        if (loadedChats.length > 0) {
          setActiveChatId(loadedChats[0].id);
        }
        setIsHydrated(true);
      }
    );

    queueMicrotask(() => {
      if (mounted) void refreshModels();
    });

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onMediaChange = () => {
      if (settingsRef.current.theme === "system") {
        applyTheme("system");
      }
    };
    media.addEventListener("change", onMediaChange);

    return () => {
      mounted = false;
      media.removeEventListener("change", onMediaChange);
    };
  }, [applyTheme, refreshModels]);

  const updateSettings = useCallback(
    (partial: Partial<ChatSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        saveSettings(next);
        if (partial.theme) applyTheme(partial.theme);
        return next;
      });
    },
    [applyTheme]
  );

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) ?? null,
    [chats, activeChatId]
  );

  const isStreamingActiveChat = activeChatId
    ? streamingChatIds.includes(activeChatId)
    : false;

  const updateChatById = useCallback(
    (chatId: string, updater: (chat: ChatSession) => ChatSession) => {
      setChats((prev) => {
        let updatedChat: ChatSession | null = null;
        const next = prev.map((c) => {
          if (c.id !== chatId) return c;
          updatedChat = updater(c);
          return updatedChat;
        });
        next.sort((a, b) => b.updatedAt - a.updatedAt);
        if (updatedChat) {
          void saveChat(updatedChat);
        }
        return next;
      });
    },
    []
  );

  const createNewChat = useCallback(() => {
    setActiveChatId(null);
  }, []);

  const selectChat = useCallback((id: string) => {
    setActiveChatId(id);
  }, []);

  const renameChat = useCallback(
    (id: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      updateChatById(id, (chat) => ({
        ...chat,
        title: trimmed,
        updatedAt: Date.now(),
      }));
    },
    [updateChatById]
  );

  const deleteChat = useCallback((id: string) => {
    const controller = abortControllersRef.current.get(id);
    if (controller) {
      controller.abort();
      abortControllersRef.current.delete(id);
    }
    streamingSetRef.current.delete(id);
    setStreamingChatIds(Array.from(streamingSetRef.current));

    setChats((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      setActiveChatId((currentActive) =>
        currentActive === id ? (remaining[0]?.id ?? null) : currentActive
      );
      return remaining;
    });
    void deleteChatFromDB(id);
  }, []);

  const stopGenerating = useCallback((chatId?: string) => {
    const targetId = chatId ?? activeChatId;
    if (!targetId) return;
    const controller = abortControllersRef.current.get(targetId);
    if (controller) {
      controller.abort();
      abortControllersRef.current.delete(targetId);
    }
    streamingSetRef.current.delete(targetId);
    setStreamingChatIds(Array.from(streamingSetRef.current));
  }, [activeChatId]);

  const streamAssistantTurn = useCallback(
    async (
      chatId: string,
      historyMessages: ChatMessage[],
      assistantMsgId: string,
      modelOverride?: string
    ) => {
      if (streamingSetRef.current.has(chatId)) return;

      const controller = new AbortController();
      abortControllersRef.current.set(chatId, controller);
      streamingSetRef.current.add(chatId);
      setStreamingChatIds(Array.from(streamingSetRef.current));

      const currentSettings = settingsRef.current;
      const requestedModel = modelOverride || currentSettings.model;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            messages: historyMessages.map((m) => ({
              role: m.role,
              content: m.content,
              attachments: m.attachments,
            })),
            model: requestedModel,
            defaultVisionModel,
            temperature: currentSettings.temperature,
            topP: currentSettings.topP,
            maxTokens: currentSettings.maxTokens,
            systemPrompt: currentSettings.systemPrompt,
          }),
        });

        if (!res.ok) {
          let errMsg = `Request failed (${res.status}).`;
          let errCode = "REQUEST_ERROR";
          let retryable = res.status >= 500 || res.status === 429;
          try {
            const errJson = (await res.json()) as {
              error?: string;
              code?: string;
              retryable?: boolean;
            };
            if (errJson.error) errMsg = errJson.error;
            if (errJson.code) errCode = errJson.code;
            if (typeof errJson.retryable === "boolean") retryable = errJson.retryable;
          } catch {
            // ignore
          }

          updateChatById(chatId, (chat) => ({
            ...chat,
            updatedAt: Date.now(),
            messages: chat.messages.map((m) =>
              m.id === assistantMsgId
                ? {
                    ...m,
                    error: { message: errMsg, code: errCode, retryable },
                  }
                : m
            ),
          }));
          return;
        }

        const headerModel = res.headers.get("X-Model-Used") || requestedModel;
        if (headerModel !== requestedModel) {
          updateChatById(chatId, (chat) => ({
            ...chat,
            messages: chat.messages.map((m) =>
              m.id === assistantMsgId ? { ...m, model: headerModel } : m
            ),
          }));
        }

        if (!res.body) {
          throw new Error("Empty response stream from server.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          let dirty = false;

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (!payload || payload === "[DONE]") continue;

            try {
              const parsed = JSON.parse(payload) as {
                meta?: { modelUsed?: string };
                error?: { message?: string };
                choices?: Array<{
                  delta?: { content?: string };
                }>;
              };

              if (parsed.meta?.modelUsed) {
                const used = parsed.meta.modelUsed;
                updateChatById(chatId, (chat) => ({
                  ...chat,
                  messages: chat.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, model: used } : m
                  ),
                }));
                continue;
              }

              if (parsed.error?.message) {
                updateChatById(chatId, (chat) => ({
                  ...chat,
                  updatedAt: Date.now(),
                  messages: chat.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: accumulated,
                          error: {
                            message: parsed.error!.message!,
                            retryable: true,
                          },
                        }
                      : m
                  ),
                }));
                return;
              }

              const token = parsed.choices?.[0]?.delta?.content;
              if (typeof token === "string" && token.length > 0) {
                accumulated += token;
                dirty = true;
              }
            } catch {
              // ignore malformed partial JSON
            }
          }

          if (dirty) {
            const snapshot = accumulated;
            updateChatById(chatId, (chat) => ({
              ...chat,
              updatedAt: Date.now(),
              messages: chat.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, content: snapshot } : m
              ),
            }));
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          // User stopped generation or deleted chat; keep partial content
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Network connection lost while streaming.";
        updateChatById(chatId, (chat) => ({
          ...chat,
          updatedAt: Date.now(),
          messages: chat.messages.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  error: { message, code: "NETWORK_ERROR", retryable: true },
                }
              : m
          ),
        }));
      } finally {
        abortControllersRef.current.delete(chatId);
        streamingSetRef.current.delete(chatId);
        setStreamingChatIds(Array.from(streamingSetRef.current));
      }
    },
    [defaultVisionModel, updateChatById]
  );

  const sendMessage = useCallback(
    async (content: string, attachments: Attachment[] = []) => {
      const trimmed = content.trim();
      if (!trimmed && attachments.length === 0) return;

      const targetChatId = activeChatId;
      if (targetChatId && streamingSetRef.current.has(targetChatId)) return;

      const now = Date.now();
      const userMsg: ChatMessage = {
        id: generateId(),
        role: "user",
        content: trimmed,
        createdAt: now,
        attachments: attachments.length > 0 ? attachments : undefined,
      };

      const assistantMsg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: "",
        createdAt: now + 1,
        model: settingsRef.current.model,
      };

      if (!targetChatId) {
        const newChatId = generateId();
        const newChat: ChatSession = {
          id: newChatId,
          title: generateChatTitle(trimmed, attachments),
          createdAt: now,
          updatedAt: now,
          model: settingsRef.current.model,
          messages: [userMsg, assistantMsg],
        };
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(newChatId);
        void saveChat(newChat);
        await streamAssistantTurn(newChatId, [userMsg], assistantMsg.id);
      } else {
        const existing = chatsRef.current.find((c) => c.id === targetChatId);
        if (!existing) return;
        const historyForApi = [...existing.messages, userMsg];
        const isFirstUserMsg = existing.messages.length === 0;

        updateChatById(targetChatId, (chat) => ({
          ...chat,
          title: isFirstUserMsg
            ? generateChatTitle(trimmed, attachments)
            : chat.title,
          updatedAt: now,
          messages: [...chat.messages, userMsg, assistantMsg],
        }));

        await streamAssistantTurn(targetChatId, historyForApi, assistantMsg.id);
      }
    },
    [activeChatId, streamAssistantTurn, updateChatById]
  );

  const regenerateResponse = useCallback(
    async (chatId: string, assistantMessageId: string) => {
      if (streamingSetRef.current.has(chatId)) return;
      const chat = chatsRef.current.find((c) => c.id === chatId);
      if (!chat) return;

      const idx = chat.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx === -1) return;

      const historyBefore = chat.messages.slice(0, idx);
      if (historyBefore.length === 0) return;

      const freshAssistant: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: "",
        createdAt: Date.now(),
        model: settingsRef.current.model,
      };

      updateChatById(chatId, (c) => ({
        ...c,
        updatedAt: Date.now(),
        messages: [...historyBefore, freshAssistant],
      }));

      await streamAssistantTurn(chatId, historyBefore, freshAssistant.id);
    },
    [streamAssistantTurn, updateChatById]
  );

  const editAndResubmit = useCallback(
    async (chatId: string, userMessageId: string, newContent: string) => {
      if (streamingSetRef.current.has(chatId)) return;
      const trimmed = newContent.trim();
      if (!trimmed) return;

      const chat = chatsRef.current.find((c) => c.id === chatId);
      if (!chat) return;

      const idx = chat.messages.findIndex((m) => m.id === userMessageId);
      if (idx === -1) return;

      const updatedUserMsg: ChatMessage = {
        ...chat.messages[idx],
        content: trimmed,
      };
      const historyForApi = [...chat.messages.slice(0, idx), updatedUserMsg];

      const freshAssistant: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: "",
        createdAt: Date.now(),
        model: settingsRef.current.model,
      };

      updateChatById(chatId, (c) => ({
        ...c,
        updatedAt: Date.now(),
        messages: [...historyForApi, freshAssistant],
      }));

      await streamAssistantTurn(chatId, historyForApi, freshAssistant.id);
    },
    [streamAssistantTurn, updateChatById]
  );

  const setFeedback = useCallback(
    (chatId: string, messageId: string, rating: FeedbackRating) => {
      updateChatById(chatId, (chat) => ({
        ...chat,
        messages: chat.messages.map((m) =>
          m.id === messageId
            ? { ...m, feedback: m.feedback === rating ? null : rating }
            : m
        ),
      }));
    },
    [updateChatById]
  );

  return {
    chats,
    activeChat,
    activeChatId,
    settings,
    isHydrated,
    models,
    modelsLoading,
    modelsError,
    defaultVisionModel,
    streamingChatIds,
    isStreamingActiveChat,
    createNewChat,
    selectChat,
    renameChat,
    deleteChat,
    sendMessage,
    stopGenerating,
    regenerateResponse,
    editAndResubmit,
    setFeedback,
    updateSettings,
    refreshModels,
  };
}
