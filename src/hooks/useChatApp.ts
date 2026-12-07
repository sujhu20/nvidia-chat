"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Attachment,
  ChatMessage,
  ChatMode,
  ChatSession,
  ChatSettings,
  DEFAULT_SETTINGS,
  FeedbackRating,
  MemoryFact,
  MessageVersion,
  ModelInfo,
  Persona,
  ProjectFolder,
  PromptTemplate,
  RagCitation,
  ResearchStep,
  UsageEntry,
  WebCitation,
} from "@/types/chat";
import {
  BUILTIN_PERSONAS,
  deleteChatFromDB,
  deleteCustomPersona,
  deleteMemory,
  deleteProject,
  deletePromptTemplate,
  loadChats,
  loadCustomPersonas,
  loadMemories,
  loadProjects,
  loadPrompts,
  loadRagChunksForChat,
  loadSettings,
  loadUsageEntries,
  saveChat,
  saveCustomPersona,
  saveMemory,
  saveProject,
  savePromptTemplate,
  saveRagChunk,
  saveSettings,
  saveUsageEntry,
} from "@/lib/storage";
import { generateChatTitle, generateId } from "@/lib/chat-utils";
import { chunkDocumentText, retrieveTopRagChunks } from "@/lib/rag";
import { isReasoningModel, pickDefaultReasoningModel } from "@/lib/nvidia";
import { parseShareableHash } from "@/lib/export-utils";
import {
  PhotoEditParams,
  applyPhotoEditsToDataUrl,
  isImageEditIntent,
} from "@/lib/image-edit-engine";

const FALLBACK_MODELS: ModelInfo[] = [
  {
    id: "nvidia/nemotron-3.5-bolt-e4b",
    name: "Nemotron 3.5 Bolt E4B",
    isVision: false,
  },
  {
    id: "nvidia/nemotron-3.5-lightning-30b-a3b",
    name: "Nemotron 3.5 Lightning 30B",
    isVision: false,
    isReasoning: true,
  },
  {
    id: "nvidia/nemotron-3.5-super-vl-120b-a12b",
    name: "Nemotron 3.5 Super VL 120B",
    isVision: true,
  },
  {
    id: "google/gemma-3-12b-it",
    name: "Gemma 3 12B IT",
    isVision: true,
  },
];

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function useChatApp() {
  const [chats, setChats] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [settings, setSettings] = useState<ChatSettings>(DEFAULT_SETTINGS);
  const [isHydrated, setIsHydrated] = useState(false);

  const [models, setModels] = useState<ModelInfo[]>(FALLBACK_MODELS);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [defaultVisionModel, setDefaultVisionModel] = useState(
    "nvidia/nemotron-3.5-super-vl-120b-a12b"
  );

  const [mode, setMode] = useState<ChatMode>("standard");
  const [compareModels, setCompareModels] = useState<string[]>([
    "nvidia/nemotron-3.5-bolt-e4b",
    "google/gemma-3-12b-it",
  ]);
  const [ragEnabled, setRagEnabled] = useState(true);

  const [projects, setProjects] = useState<ProjectFolder[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [memories, setMemories] = useState<MemoryFact[]>([]);
  const [customPersonas, setCustomPersonas] = useState<Persona[]>([]);
  const [activePersonaId, setActivePersonaId] = useState<string | null>(null);
  const [prompts, setPrompts] = useState<PromptTemplate[]>([]);
  const [usageEntries, setUsageEntries] = useState<UsageEntry[]>([]);

  const [streamingChatIds, setStreamingChatIds] = useState<string[]>([]);

  const chatsRef = useRef<ChatSession[]>(chats);
  const settingsRef = useRef<ChatSettings>(settings);
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());
  const streamingSetRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const allPersonas = useMemo(
    () => [...BUILTIN_PERSONAS, ...customPersonas],
    [customPersonas]
  );

  const applyVisualSettings = useCallback((s: ChatSettings) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;

    root.classList.remove("dark", "amoled");
    if (s.theme === "amoled") {
      root.classList.add("amoled");
    } else if (s.theme === "dark" || (s.theme === "system" && prefersDark)) {
      root.classList.add("dark");
    }

    root.setAttribute("data-accent", s.accent);
    const fontMap = { sm: "0.875rem", md: "0.96875rem", lg: "1.0625rem" };
    root.style.setProperty("--chat-font-size", fontMap[s.fontSize]);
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
    applyVisualSettings(loadedSettings);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    Promise.all([
      Promise.resolve(loadedSettings),
      loadChats(),
      loadProjects(),
      loadMemories(),
      loadCustomPersonas(),
      loadPrompts(),
      loadUsageEntries(),
    ]).then(
      ([
        initialSettings,
        loadedChats,
        loadedProjects,
        loadedMemories,
        loadedPersonas,
        loadedPrompts,
        loadedUsage,
      ]) => {
        if (!mounted) return;
        setSettings(initialSettings);
        setProjects(loadedProjects);
        setMemories(loadedMemories);
        setCustomPersonas(loadedPersonas);
        setPrompts(loadedPrompts);
        setUsageEntries(loadedUsage);

        const shared =
          typeof window !== "undefined"
            ? parseShareableHash(window.location.hash)
            : null;
        if (shared) {
          setChats([shared, ...loadedChats]);
          setActiveChatId(shared.id);
        } else {
          setChats(loadedChats);
          if (loadedChats.length > 0) {
            setActiveChatId(loadedChats[0].id);
          }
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
        applyVisualSettings(settingsRef.current);
      }
    };
    media.addEventListener("change", onMediaChange);

    return () => {
      mounted = false;
      media.removeEventListener("change", onMediaChange);
    };
  }, [applyVisualSettings, refreshModels]);

  const updateSettings = useCallback(
    (partial: Partial<ChatSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        saveSettings(next);
        applyVisualSettings(next);
        return next;
      });
    },
    [applyVisualSettings]
  );

  const visibleChats = useMemo(() => {
    if (!activeProjectId) return chats;
    return chats.filter((c) => c.projectId === activeProjectId);
  }, [chats, activeProjectId]);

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

  const togglePinChat = useCallback(
    (id: string) => {
      updateChatById(id, (chat) => ({
        ...chat,
        pinned: !chat.pinned,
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

  const stopGenerating = useCallback(
    (chatId?: string) => {
      const targetId = chatId ?? activeChatId;
      if (!targetId) return;
      const controller = abortControllersRef.current.get(targetId);
      if (controller) {
        controller.abort();
        abortControllersRef.current.delete(targetId);
      }
      streamingSetRef.current.delete(targetId);
      setStreamingChatIds(Array.from(streamingSetRef.current));
    },
    [activeChatId]
  );

  const addMemoryFact = useCallback((fact: string) => {
    const trimmed = fact.trim();
    if (!trimmed) return;
    const item: MemoryFact = {
      id: generateId(),
      fact: trimmed,
      createdAt: Date.now(),
    };
    setMemories((prev) => [item, ...prev]);
    void saveMemory(item);
  }, []);

  const removeMemoryFact = useCallback((id: string) => {
    setMemories((prev) => prev.filter((m) => m.id !== id));
    void deleteMemory(id);
  }, []);

  const saveProjectFolder = useCallback((p: ProjectFolder) => {
    setProjects((prev) => {
      const exists = prev.some((x) => x.id === p.id);
      return exists ? prev.map((x) => (x.id === p.id ? p : x)) : [p, ...prev];
    });
    void saveProject(p);
  }, []);

  const removeProjectFolder = useCallback((id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    setActiveProjectId((curr) => (curr === id ? null : curr));
    void deleteProject(id);
  }, []);

  const savePersonaItem = useCallback((p: Persona) => {
    setCustomPersonas((prev) => [p, ...prev]);
    void saveCustomPersona(p);
  }, []);

  const removePersonaItem = useCallback((id: string) => {
    setCustomPersonas((prev) => prev.filter((p) => p.id !== id));
    setActivePersonaId((curr) => (curr === id ? null : curr));
    void deleteCustomPersona(id);
  }, []);

  const savePromptItem = useCallback((p: PromptTemplate) => {
    setPrompts((prev) => [p, ...prev]);
    void savePromptTemplate(p);
  }, []);

  const removePromptItem = useCallback((id: string) => {
    setPrompts((prev) => prev.filter((p) => p.id !== id));
    void deletePromptTemplate(id);
  }, []);

  const buildComposedSystemPrompt = useCallback(
    (chat: ChatSession | undefined) => {
      const parts: string[] = [];
      const personaId = chat?.personaId ?? activePersonaId;
      const persona = allPersonas.find((p) => p.id === personaId);
      parts.push(persona ? persona.systemPrompt : settingsRef.current.systemPrompt);

      const projectId = chat?.projectId ?? activeProjectId;
      const project = projects.find((p) => p.id === projectId);
      if (project?.instructions) {
        parts.push(`Project Instructions (${project.name}):\n${project.instructions}`);
      }

      if (settingsRef.current.memoryEnabled && memories.length > 0) {
        const memLines = memories.map((m) => `- ${m.fact}`).join("\n");
        parts.push(`Saved User Memory:\n${memLines}`);
      }
      return parts.filter(Boolean).join("\n\n");
    },
    [activePersonaId, activeProjectId, allPersonas, memories, projects]
  );

  const indexAttachmentsForRag = useCallback(
    async (chatId: string, attachments: Attachment[]) => {
      const docFiles = attachments.filter((a) => a.kind === "file" && a.text);
      if (docFiles.length === 0) return;

      for (const file of docFiles) {
        if (file.kind !== "file") continue;
        const chunks = chunkDocumentText(file.text, file.name);
        if (chunks.length === 0) continue;
        try {
          const res = await fetch("/api/embed", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              texts: chunks.map((c) => c.text),
              inputType: "passage",
            }),
          });
          if (!res.ok) continue;
          const data = (await res.json()) as { embeddings?: number[][] };
          if (!Array.isArray(data.embeddings)) continue;
          for (let i = 0; i < chunks.length; i++) {
            const emb = data.embeddings[i];
            if (!emb) continue;
            await saveRagChunk({
              id: `${chatId}-${file.id}-${i}`,
              chatId,
              fileName: file.name,
              section: chunks[i].section,
              text: chunks[i].text,
              embedding: emb,
            });
          }
        } catch {
          // RAG indexing is best-effort
        }
      }
    },
    []
  );

  const streamSingleCompletion = useCallback(
    async (opts: {
      chatId: string;
      historyMessages: ChatMessage[];
      assistantMsgId: string;
      modelOverride?: string;
      systemPromptOverride?: string;
      citations?: WebCitation[];
      ragCitations?: RagCitation[];
      endpoint?: "/api/chat" | "/api/research";
      researchQuery?: string;
      signal: AbortSignal;
    }) => {
      const startTime = performance.now();
      const currentSettings = settingsRef.current;
      const requestedModel = opts.modelOverride || currentSettings.model;

      const res = await fetch(opts.endpoint ?? "/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: opts.signal,
        body: JSON.stringify(
          opts.endpoint === "/api/research"
            ? {
                query: opts.researchQuery,
                model: requestedModel,
                systemPrompt: opts.systemPromptOverride ?? currentSettings.systemPrompt,
              }
            : {
                messages: opts.historyMessages.map((m) => ({
                  role: m.role,
                  content: m.content,
                  attachments: m.attachments,
                })),
                model: requestedModel,
                defaultVisionModel,
                temperature: currentSettings.temperature,
                topP: currentSettings.topP,
                maxTokens: currentSettings.maxTokens,
                systemPrompt:
                  opts.systemPromptOverride ?? currentSettings.systemPrompt,
              }
        ),
      });

      if (!res.ok) {
        let errMsg =
          res.status === 413
            ? "Request payload too large (413). Try a smaller image or fewer attachments."
            : `Request failed (${res.status}).`;
        let errCode = res.status === 413 ? "PAYLOAD_TOO_LARGE" : "REQUEST_ERROR";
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
        updateChatById(opts.chatId, (chat) => ({
          ...chat,
          updatedAt: Date.now(),
          messages: chat.messages.map((m) =>
            m.id === opts.assistantMsgId
              ? { ...m, error: { message: errMsg, code: errCode, retryable } }
              : m
          ),
        }));
        return;
      }

      const headerModel = res.headers.get("X-Model-Used") || requestedModel;
      if (opts.citations || opts.ragCitations || headerModel !== requestedModel) {
        updateChatById(opts.chatId, (chat) => ({
          ...chat,
          messages: chat.messages.map((m) =>
            m.id === opts.assistantMsgId
              ? {
                  ...m,
                  model: headerModel,
                  citations: opts.citations ?? m.citations,
                  ragCitations: opts.ragCitations ?? m.ragCitations,
                }
              : m
          ),
        }));
      }

      if (!res.body) throw new Error("Empty response stream.");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      let accumulatedReasoning = "";
      const stepsMap = new Map<string, ResearchStep>();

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
              researchStep?: ResearchStep;
              citations?: WebCitation[];
              error?: { message?: string };
              choices?: Array<{
                delta?: { content?: string; reasoning_content?: string };
              }>;
            };

            if (parsed.researchStep) {
              stepsMap.set(parsed.researchStep.id, parsed.researchStep);
              const stepsArr = Array.from(stepsMap.values());
              updateChatById(opts.chatId, (chat) => ({
                ...chat,
                messages: chat.messages.map((m) =>
                  m.id === opts.assistantMsgId
                    ? { ...m, researchSteps: stepsArr }
                    : m
                ),
              }));
              continue;
            }

            if (parsed.citations) {
              updateChatById(opts.chatId, (chat) => ({
                ...chat,
                messages: chat.messages.map((m) =>
                  m.id === opts.assistantMsgId
                    ? { ...m, citations: parsed.citations }
                    : m
                ),
              }));
              continue;
            }

            if (parsed.meta?.modelUsed) {
              const used = parsed.meta.modelUsed;
              updateChatById(opts.chatId, (chat) => ({
                ...chat,
                messages: chat.messages.map((m) =>
                  m.id === opts.assistantMsgId ? { ...m, model: used } : m
                ),
              }));
              continue;
            }

            if (parsed.error?.message) {
              updateChatById(opts.chatId, (chat) => ({
                ...chat,
                updatedAt: Date.now(),
                messages: chat.messages.map((m) =>
                  m.id === opts.assistantMsgId
                    ? {
                        ...m,
                        content: accumulated,
                        reasoning: accumulatedReasoning || undefined,
                        error: { message: parsed.error!.message!, retryable: true },
                      }
                    : m
                ),
              }));
              return;
            }

            const delta = parsed.choices?.[0]?.delta;
            if (typeof delta?.reasoning_content === "string" && delta.reasoning_content) {
              accumulatedReasoning += delta.reasoning_content;
              dirty = true;
            }
            if (typeof delta?.content === "string" && delta.content) {
              accumulated += delta.content;
              dirty = true;
            }
          } catch {
            // ignore partial JSON
          }
        }

        if (dirty) {
          const snapContent = accumulated;
          const snapReasoning = accumulatedReasoning;
          updateChatById(opts.chatId, (chat) => ({
            ...chat,
            updatedAt: Date.now(),
            messages: chat.messages.map((m) =>
              m.id === opts.assistantMsgId
                ? {
                    ...m,
                    content: snapContent,
                    reasoning: snapReasoning || undefined,
                  }
                : m
            ),
          }));
        }
      }

      const latencyMs = Math.round(performance.now() - startTime);
      const tokens = estimateTokens(accumulated + accumulatedReasoning);
      updateChatById(opts.chatId, (chat) => ({
        ...chat,
        messages: chat.messages.map((m) =>
          m.id === opts.assistantMsgId
            ? { ...m, metrics: { tokens, latencyMs } }
            : m
        ),
      }));

      const usage: UsageEntry = {
        id: generateId(),
        model: headerModel,
        tokens,
        latencyMs,
        timestamp: Date.now(),
      };
      setUsageEntries((prev) => [usage, ...prev]);
      void saveUsageEntry(usage);
    },
    [defaultVisionModel, updateChatById]
  );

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

      try {
        const chat = chatsRef.current.find((c) => c.id === chatId);
        let systemPrompt = buildComposedSystemPrompt(chat);
        const lastUserMsg = [...historyMessages]
          .reverse()
          .find((m) => m.role === "user");
        const queryText = lastUserMsg?.content?.trim() || "";

        // RAG retrieval if enabled and chat has indexed chunks
        let ragCitations: RagCitation[] | undefined;
        if (ragEnabled && queryText) {
          try {
            const chunks = await loadRagChunksForChat(chatId);
            if (chunks.length > 0) {
              const embRes = await fetch("/api/embed", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify({ texts: [queryText], inputType: "query" }),
              });
              if (embRes.ok) {
                const embJson = (await embRes.json()) as {
                  embeddings?: number[][];
                };
                const qVec = embJson.embeddings?.[0];
                if (qVec) {
                  ragCitations = retrieveTopRagChunks(qVec, chunks, 5);
                  if (ragCitations.length > 0) {
                    const ragContext = ragCitations
                      .map(
                        (r, i) =>
                          `[Doc ${i + 1}: ${r.section}]\n${r.excerpt}`
                      )
                      .join("\n\n");
                    systemPrompt += `\n\nRelevant Document Excerpts (cite as [Doc N] when used):\n${ragContext}`;
                  }
                }
              }
            }
          } catch {
            // continue without RAG if aborted or failed
          }
        }

        // Deep Research mode
        if (mode === "research" && queryText) {
          await streamSingleCompletion({
            chatId,
            historyMessages,
            assistantMsgId,
            modelOverride,
            systemPromptOverride: systemPrompt,
            ragCitations,
            endpoint: "/api/research",
            researchQuery: queryText,
            signal: controller.signal,
          });
          return;
        }

        // Web Search mode
        let citations: WebCitation[] | undefined;
        if (mode === "search" && queryText) {
          try {
            const sRes = await fetch("/api/search", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: controller.signal,
              body: JSON.stringify({ query: queryText, maxResults: 6 }),
            });
            if (sRes.ok) {
              const sJson = (await sRes.json()) as { results?: WebCitation[] };
              if (sJson.results?.length) {
                citations = sJson.results;
                const webContext = citations
                  .map(
                    (c) => `[${c.index}] ${c.title} (${c.url})\n${c.snippet}`
                  )
                  .join("\n\n");
                systemPrompt += `\n\nWeb Search Results (cite sources inline as [1], [2], etc.):\n${webContext}`;
              }
            }
          } catch {
            // continue without search if failed
          }
        }

        // Reasoning mode model selection
        let chosenModel = modelOverride || settingsRef.current.model;
        if (mode === "reasoning" && !isReasoningModel(chosenModel)) {
          chosenModel = pickDefaultReasoningModel(models);
        }

        await streamSingleCompletion({
          chatId,
          historyMessages,
          assistantMsgId,
          modelOverride: chosenModel,
          systemPromptOverride: systemPrompt,
          citations,
          ragCitations,
          endpoint: "/api/chat",
          signal: controller.signal,
        });
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        const message =
          err instanceof Error ? err.message : "Network connection lost.";
        updateChatById(chatId, (chat) => ({
          ...chat,
          updatedAt: Date.now(),
          messages: chat.messages.map((m) =>
            m.id === assistantMsgId
              ? { ...m, error: { message, code: "NETWORK_ERROR", retryable: true } }
              : m
          ),
        }));
      } finally {
        abortControllersRef.current.delete(chatId);
        streamingSetRef.current.delete(chatId);
        setStreamingChatIds(Array.from(streamingSetRef.current));
      }
    },
    [
      buildComposedSystemPrompt,
      mode,
      models,
      ragEnabled,
      streamSingleCompletion,
      updateChatById,
    ]
  );

  const sendMessage = useCallback(
    async (content: string, attachments: Attachment[] = []) => {
      const trimmed = content.trim();
      if (!trimmed && attachments.length === 0) return;

      const targetChatId = activeChatId;
      if (targetChatId && streamingSetRef.current.has(targetChatId)) return;

      // Auto-save memory if user says "remember ..."
      if (
        settingsRef.current.memoryEnabled &&
        /^remember(\s+that)?\s+/i.test(trimmed)
      ) {
        const fact = trimmed.replace(/^remember(\s+that)?\s+/i, "").trim();
        if (fact.length > 3 && fact.length < 220) {
          addMemoryFact(fact);
        }
      }

      const now = Date.now();
      const userMsg: ChatMessage = {
        id: generateId(),
        role: "user",
        content: trimmed,
        createdAt: now,
        attachments: attachments.length > 0 ? attachments : undefined,
      };

      // Compare Mode: create 2-3 side-by-side assistant bubbles
      const modelsToRun =
        mode === "compare" && compareModels.length >= 2
          ? compareModels.slice(0, 3)
          : [settingsRef.current.model];

      const assistantMsgs: ChatMessage[] = modelsToRun.map((mId, idx) => ({
        id: generateId(),
        role: "assistant",
        content: "",
        createdAt: now + 1 + idx,
        model: mId,
      }));

      let finalChatId = targetChatId;
      let historyForApi: ChatMessage[] = [userMsg];

      if (!finalChatId) {
        finalChatId = generateId();
        const newChat: ChatSession = {
          id: finalChatId,
          title: generateChatTitle(trimmed, attachments),
          createdAt: now,
          updatedAt: now,
          model: settingsRef.current.model,
          projectId: activeProjectId,
          personaId: activePersonaId,
          messages: [userMsg, ...assistantMsgs],
        };
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(finalChatId);
        void saveChat(newChat);
      } else {
        const existing = chatsRef.current.find((c) => c.id === finalChatId);
        if (!existing) return;
        historyForApi = [...existing.messages, userMsg];
        const isFirstUserMsg = existing.messages.length === 0;

        updateChatById(finalChatId, (chat) => ({
          ...chat,
          title: isFirstUserMsg
            ? generateChatTitle(trimmed, attachments)
            : chat.title,
          updatedAt: now,
          messages: [...chat.messages, userMsg, ...assistantMsgs],
        }));
      }

      if (attachments.length > 0 && ragEnabled) {
        void indexAttachmentsForRag(finalChatId, attachments);
      }

      // Direct in-chat AI photo editing when user asks to edit an uploaded/recent photo
      const uploadedImage = attachments.find((a) => a.kind === "image");
      const chatImages =
        historyForApi
          .flatMap((m) => m.attachments ?? [])
          .filter((a) => a.kind === "image") ?? [];
      const targetImage =
        uploadedImage ??
        (chatImages.length > 0 ? chatImages[chatImages.length - 1] : undefined);

      if (targetImage && targetImage.kind === "image" && isImageEditIntent(trimmed)) {
        const targetAssistantId = assistantMsgs[0].id;
        streamingSetRef.current.add(finalChatId);
        setStreamingChatIds(Array.from(streamingSetRef.current));
        try {
          const planRes = await fetch("/api/photo-edit-plan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ instruction: trimmed }),
          });
          if (planRes.ok) {
            const plan = (await planRes.json()) as {
              params?: Partial<PhotoEditParams>;
              summary?: string;
            };
            const editedUrl = await applyPhotoEditsToDataUrl(
              targetImage.dataUrl,
              plan.params ?? {}
            );
            updateChatById(finalChatId, (c) => ({
              ...c,
              updatedAt: Date.now(),
              messages: c.messages.map((m) =>
                m.id === targetAssistantId
                  ? {
                      ...m,
                      content:
                        plan.summary ||
                        "Here is your edited photo. You can download it or click **Edit in Studio** to fine-tune it.",
                      generatedImages: [editedUrl],
                    }
                  : m
              ),
            }));
            return;
          }
        } catch {
          // fall through to normal LLM response if edit planner fails
        } finally {
          streamingSetRef.current.delete(finalChatId);
          setStreamingChatIds(Array.from(streamingSetRef.current));
        }
      }

      if (modelsToRun.length === 1) {
        await streamAssistantTurn(finalChatId, historyForApi, assistantMsgs[0].id);
      } else {
        const controller = new AbortController();
        abortControllersRef.current.set(finalChatId, controller);
        streamingSetRef.current.add(finalChatId);
        setStreamingChatIds(Array.from(streamingSetRef.current));
        const sysPrompt = buildComposedSystemPrompt(
          chatsRef.current.find((c) => c.id === finalChatId)
        );
        try {
          await Promise.all(
            assistantMsgs.map((am, idx) =>
              streamSingleCompletion({
                chatId: finalChatId!,
                historyMessages: historyForApi,
                assistantMsgId: am.id,
                modelOverride: modelsToRun[idx],
                systemPromptOverride: sysPrompt,
                signal: controller.signal,
              })
            )
          );
        } finally {
          abortControllersRef.current.delete(finalChatId);
          streamingSetRef.current.delete(finalChatId);
          setStreamingChatIds(Array.from(streamingSetRef.current));
        }
      }
    },
    [
      activeChatId,
      activePersonaId,
      activeProjectId,
      addMemoryFact,
      buildComposedSystemPrompt,
      compareModels,
      indexAttachmentsForRag,
      mode,
      ragEnabled,
      streamAssistantTurn,
      streamSingleCompletion,
      updateChatById,
    ]
  );

  const regenerateResponse = useCallback(
    async (chatId: string, assistantMessageId: string) => {
      if (streamingSetRef.current.has(chatId)) return;
      const chat = chatsRef.current.find((c) => c.id === chatId);
      if (!chat) return;

      const idx = chat.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx === -1) return;

      const existingMsg = chat.messages[idx];
      const historyBefore = chat.messages.slice(0, idx);
      if (historyBefore.length === 0) return;

      const prevVersion: MessageVersion = {
        content: existingMsg.content,
        reasoning: existingMsg.reasoning,
        model: existingMsg.model,
        createdAt: existingMsg.createdAt,
        citations: existingMsg.citations,
        ragCitations: existingMsg.ragCitations,
        researchSteps: existingMsg.researchSteps,
        metrics: existingMsg.metrics,
        error: existingMsg.error,
      };
      const existingVersions = existingMsg.versions ?? [prevVersion];
      const nextVersions = [
        ...existingVersions,
        {
          content: "",
          model: settingsRef.current.model,
          createdAt: Date.now(),
        },
      ];

      updateChatById(chatId, (c) => ({
        ...c,
        updatedAt: Date.now(),
        messages: c.messages.slice(0, idx + 1).map((m) =>
          m.id === assistantMessageId
            ? {
                ...m,
                content: "",
                reasoning: undefined,
                error: undefined,
                citations: undefined,
                ragCitations: undefined,
                researchSteps: undefined,
                model: settingsRef.current.model,
                versions: nextVersions,
                activeVersionIndex: nextVersions.length - 1,
              }
            : m
        ),
      }));

      await streamAssistantTurn(chatId, historyBefore, assistantMessageId);

      // Sync final content into the latest branch version
      updateChatById(chatId, (c) => ({
        ...c,
        messages: c.messages.map((m) => {
          if (m.id !== assistantMessageId || !m.versions?.length) return m;
          const updatedVersions = [...m.versions];
          const activeIdx = m.activeVersionIndex ?? updatedVersions.length - 1;
          updatedVersions[activeIdx] = {
            content: m.content,
            reasoning: m.reasoning,
            model: m.model,
            createdAt: m.createdAt,
            citations: m.citations,
            ragCitations: m.ragCitations,
            researchSteps: m.researchSteps,
            metrics: m.metrics,
            error: m.error,
          };
          return { ...m, versions: updatedVersions };
        }),
      }));
    },
    [streamAssistantTurn, updateChatById]
  );

  const switchMessageVersion = useCallback(
    (chatId: string, messageId: string, direction: -1 | 1) => {
      updateChatById(chatId, (c) => ({
        ...c,
        messages: c.messages.map((m) => {
          if (m.id !== messageId || !m.versions || m.versions.length <= 1) {
            return m;
          }
          const current = m.activeVersionIndex ?? m.versions.length - 1;
          const nextIdx = Math.max(
            0,
            Math.min(m.versions.length - 1, current + direction)
          );
          const v = m.versions[nextIdx];
          return {
            ...m,
            activeVersionIndex: nextIdx,
            content: v.content,
            reasoning: v.reasoning,
            model: v.model,
            citations: v.citations,
            ragCitations: v.ragCitations,
            researchSteps: v.researchSteps,
            metrics: v.metrics,
            error: v.error,
          };
        }),
      }));
    },
    [updateChatById]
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

  const addGeneratedImageMessage = useCallback(
    (prompt: string, imageUrl: string, model: string) => {
      const now = Date.now();
      const userMsg: ChatMessage = {
        id: generateId(),
        role: "user",
        content: `Generate image: ${prompt}`,
        createdAt: now,
      };
      const assistantMsg: ChatMessage = {
        id: generateId(),
        role: "assistant",
        content: `Generated image for: *${prompt}*`,
        model,
        createdAt: now + 1,
        generatedImages: [imageUrl],
      };

      if (!activeChatId) {
        const newId = generateId();
        const newChat: ChatSession = {
          id: newId,
          title: generateChatTitle(prompt),
          createdAt: now,
          updatedAt: now,
          messages: [userMsg, assistantMsg],
        };
        setChats((prev) => [newChat, ...prev]);
        setActiveChatId(newId);
        void saveChat(newChat);
      } else {
        updateChatById(activeChatId, (c) => ({
          ...c,
          updatedAt: now,
          messages: [...c.messages, userMsg, assistantMsg],
        }));
      }
    },
    [activeChatId, updateChatById]
  );

  return {
    chats: visibleChats,
    allChats: chats,
    activeChat,
    activeChatId,
    settings,
    isHydrated,
    models,
    modelsLoading,
    modelsError,
    defaultVisionModel,
    mode,
    setMode,
    compareModels,
    setCompareModels,
    ragEnabled,
    setRagEnabled,
    projects,
    activeProjectId,
    setActiveProjectId,
    saveProjectFolder,
    removeProjectFolder,
    memories,
    addMemoryFact,
    removeMemoryFact,
    personas: allPersonas,
    activePersonaId,
    setActivePersonaId,
    savePersonaItem,
    removePersonaItem,
    prompts,
    savePromptItem,
    removePromptItem,
    usageEntries,
    streamingChatIds,
    isStreamingActiveChat,
    createNewChat,
    selectChat,
    renameChat,
    togglePinChat,
    deleteChat,
    sendMessage,
    stopGenerating,
    regenerateResponse,
    switchMessageVersion,
    editAndResubmit,
    setFeedback,
    updateSettings,
    refreshModels,
    addGeneratedImageMessage,
  };
}
