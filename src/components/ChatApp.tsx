"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ArrowDown,
  Code2,
  Command,
  Download,
  FileSearch,
  FolderKanban,
  Lightbulb,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftOpen,
  Settings,
  Share2,
  Sparkles,
  SquarePen,
  Sun,
  Upload,
} from "lucide-react";
import { useChatApp } from "@/hooks/useChatApp";
import { exportChatAsMarkdown, generateId } from "@/lib/chat-utils";
import {
  createShareableLink,
  exportAsDocx,
  exportAsPdf,
  exportChatJsonFile,
  exportChatMarkdownFile,
} from "@/lib/export-utils";
import { TRANSLATIONS } from "@/lib/i18n";
import {
  CanvasArtifact,
  ChatMessage,
  FileAttachment,
  ImageAttachment,
} from "@/types/chat";
import { Sidebar } from "./Sidebar";
import { ModelPicker } from "./ModelPicker";
import { ChatMessageItem } from "./ChatMessageItem";
import { Composer } from "./Composer";
import { SettingsModal } from "./SettingsModal";
import { CommandPalette } from "./CommandPalette";
import { CanvasPanel } from "./CanvasPanel";
import { PythonSandboxModal } from "./PythonSandboxModal";
import { MediaEditorModal } from "./MediaEditorModal";
import {
  ImageGenModal,
  PersonasModal,
  ProjectsModal,
  PromptsModal,
  UsageModal,
} from "./WorkspaceModals";
import { useToast } from "./ToastProvider";

const SUGGESTION_CHIPS = [
  {
    icon: <Lightbulb className="h-4 w-4 text-amber-500" />,
    title: "Explain quantum computing",
    prompt: "Explain quantum computing in simple terms with a real-world analogy.",
  },
  {
    icon: <Code2 className="h-4 w-4 text-sky-500" />,
    title: "Write a Python CSV parser",
    prompt:
      "Write a clean Python script using standard library csv to aggregate sales by category.",
  },
  {
    icon: <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />,
    title: "Compare REST vs GraphQL",
    prompt:
      "Compare REST and GraphQL in a concise Markdown table with pros, cons, and best use cases.",
  },
  {
    icon: <FileSearch className="h-4 w-4 text-purple-500" />,
    title: "Create a Mermaid diagram",
    prompt:
      "Draw a Mermaid flowchart showing how an OAuth 2.0 PKCE login flow works.",
  },
];

function getTimeGreeting(lang: "en" | "hi" | "pa"): string {
  const hour = new Date().getHours();
  const t = TRANSLATIONS[lang];
  if (hour < 12) return t.greetingMorning;
  if (hour < 18) return t.greetingAfternoon;
  return t.greetingEvening;
}

export function ChatApp() {
  const { toast } = useToast();
  const {
    chats,
    allChats,
    activeChat,
    activeChatId,
    settings,
    isHydrated,
    models,
    modelsLoading,
    modelsError,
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
    personas,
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
  } = useChatApp();

  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [personasOpen, setPersonasOpen] = useState(false);
  const [promptsOpen, setPromptsOpen] = useState(false);
  const [usageOpen, setUsageOpen] = useState(false);
  const [imageGenOpen, setImageGenOpen] = useState(false);
  const [pythonOpen, setPythonOpen] = useState(false);
  const [pythonCode, setPythonCode] = useState<string | undefined>(undefined);
  const [insertedPrompt, setInsertedPrompt] = useState<string | null>(null);
  const [mediaEditorOpen, setMediaEditorOpen] = useState(false);
  const [mediaEditorImage, setMediaEditorImage] = useState<{
    name: string;
    dataUrl: string;
  } | null>(null);
  const [editedImageToAttach, setEditedImageToAttach] =
    useState<ImageAttachment | null>(null);

  const [canvasArtifact, setCanvasArtifact] = useState<CanvasArtifact | null>(
    null
  );

  // Drag-and-drop state
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const dragDepthRef = useRef(0);
  const [droppedFiles, setDroppedFiles] = useState<FileList | null>(null);

  // Mobile swipe gesture
  const touchStartXRef = useRef<number | null>(null);

  // Smart auto-scroll
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [isUserScrolledUp, setIsUserScrolledUp] = useState(false);

  const t = TRANSLATIONS[settings.language];
  const widthClass =
    settings.chatWidth === "compact"
      ? "max-w-2xl"
      : settings.chatWidth === "wide"
        ? "max-w-5xl"
        : "max-w-3xl";

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    setIsUserScrolledUp(false);
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setIsUserScrolledUp(distanceFromBottom > 90);
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => scrollToBottom("auto"));
    return () => cancelAnimationFrame(id);
  }, [activeChatId, scrollToBottom]);

  const lastMsgContent =
    activeChat?.messages[activeChat.messages.length - 1]?.content ?? "";
  useEffect(() => {
    if (!isUserScrolledUp) {
      const el = scrollContainerRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    }
  }, [activeChat?.messages.length, lastMsgContent, isUserScrolledUp]);

  const openCodeInCanvas = useCallback((code: string, language: string) => {
    const now = Date.now();
    setCanvasArtifact({
      id: generateId(),
      title: `Artifact (${language || "text"})`,
      language: language || "text",
      content: code,
      versions: [{ id: generateId(), content: code, createdAt: now, label: "Initial" }],
      updatedAt: now,
    });
  }, []);

  const openBlankCanvas = useCallback(() => {
    const now = Date.now();
    setCanvasArtifact((prev) =>
      prev ?? {
        id: generateId(),
        title: "Untitled Canvas",
        language: "html",
        content:
          "<!DOCTYPE html>\n<html>\n<body style='font-family:sans-serif;padding:24px'>\n  <h1>Hello Canvas</h1>\n  <p>Edit this HTML and click Preview.</p>\n</body>\n</html>",
        versions: [],
        updatedAt: now,
      }
    );
  }, []);

  const attachedChatFiles = useMemo<FileAttachment[]>(() => {
    if (!activeChat) return [];
    const files: FileAttachment[] = [];
    for (const m of activeChat.messages) {
      if (!m.attachments) continue;
      for (const a of m.attachments) {
        if (a.kind === "file") files.push(a);
      }
    }
    return files;
  }, [activeChat]);

  // Group consecutive assistant messages (for Compare Mode side-by-side layout)
  const messageBlocks = useMemo(() => {
    if (!activeChat) return [];
    const blocks: Array<{ kind: "single"; msg: ChatMessage; idx: number } | { kind: "compare"; msgs: Array<{ msg: ChatMessage; idx: number }> }> = [];
    let i = 0;
    while (i < activeChat.messages.length) {
      const curr = activeChat.messages[i];
      if (
        curr.role === "assistant" &&
        i + 1 < activeChat.messages.length &&
        activeChat.messages[i + 1].role === "assistant"
      ) {
        const group: Array<{ msg: ChatMessage; idx: number }> = [];
        while (
          i < activeChat.messages.length &&
          activeChat.messages[i].role === "assistant"
        ) {
          group.push({ msg: activeChat.messages[i], idx: i });
          i += 1;
        }
        blocks.push({ kind: "compare", msgs: group });
      } else {
        blocks.push({ kind: "single", msg: curr, idx: i });
        i += 1;
      }
    }
    return blocks;
  }, [activeChat]);

  const activeProject = projects.find((p) => p.id === activeProjectId);
  const activePersona = personas.find((p) => p.id === activePersonaId);

  const toggleQuickTheme = () => {
    const isCurrentlyDark =
      document.documentElement.classList.contains("dark") ||
      document.documentElement.classList.contains("amoled");
    updateSettings({ theme: isCurrentlyDark ? "light" : "dark" });
  };

  return (
    <div
      className="relative flex h-dvh w-full overflow-hidden bg-[var(--bg-main)] text-[var(--text-primary)]"
      onTouchStart={(e) => {
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartXRef.current === null) return;
        const endX = e.changedTouches[0]?.clientX ?? 0;
        const delta = endX - touchStartXRef.current;
        if (touchStartXRef.current < 36 && delta > 70) {
          setIsMobileSidebarOpen(true);
        } else if (isMobileSidebarOpen && delta < -70) {
          setIsMobileSidebarOpen(false);
        }
        touchStartXRef.current = null;
      }}
      onDragEnter={(e) => {
        e.preventDefault();
        dragDepthRef.current += 1;
        if (e.dataTransfer?.types.includes("Files")) setIsDraggingOver(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        e.preventDefault();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setIsDraggingOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepthRef.current = 0;
        setIsDraggingOver(false);
        if (e.dataTransfer?.files?.length) setDroppedFiles(e.dataTransfer.files);
      }}
    >
      {isDraggingOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-[var(--accent-primary)] bg-[var(--bg-elevated)] px-10 py-8 shadow-2xl">
            <Upload className="h-10 w-10 text-[var(--accent-primary)]" />
            <p className="text-base font-semibold">Drop files, images, or videos</p>
            <p className="text-xs text-[var(--text-muted)]">
              Images, Video, PDF, DOCX, XLSX, PPTX, ZIP, CSV, and code files
            </p>
          </div>
        </div>
      )}

      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        streamingChatIds={streamingChatIds}
        language={settings.language}
        isDesktopOpen={isDesktopSidebarOpen}
        isMobileOpen={isMobileSidebarOpen}
        onToggleDesktop={() => setIsDesktopSidebarOpen((v) => !v)}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onNewChat={createNewChat}
        onSelectChat={selectChat}
        onRenameChat={renameChat}
        onTogglePinChat={togglePinChat}
        onDeleteChat={deleteChat}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenProjects={() => setProjectsOpen(true)}
        onOpenPersonas={() => setPersonasOpen(true)}
        onOpenPrompts={() => setPromptsOpen(true)}
        onOpenUsage={() => setUsageOpen(true)}
      />

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Glass Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)]/60 bg-[var(--bg-main)]/80 px-3 backdrop-blur-md sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {!isDesktopSidebarOpen && (
              <>
                <button
                  type="button"
                  onClick={() => setIsDesktopSidebarOpen(true)}
                  aria-label="Open sidebar"
                  title="Open sidebar"
                  className="hidden md:inline-flex rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
                >
                  <PanelLeftOpen className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={createNewChat}
                  aria-label={t.newChat}
                  title={t.newChat}
                  className="hidden md:inline-flex rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
                >
                  <SquarePen className="h-5 w-5" />
                </button>
              </>
            )}

            <ModelPicker
              models={models}
              selectedModel={settings.model}
              onSelectModel={(modelId) => updateSettings({ model: modelId })}
              loading={modelsLoading}
              error={modelsError}
              onRefresh={refreshModels}
            />

            {activeProject && (
              <button
                type="button"
                onClick={() => setProjectsOpen(true)}
                className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 py-1 text-[11px] font-medium"
              >
                <FolderKanban className="h-3 w-3 text-[var(--accent-primary)]" />
                {activeProject.name}
              </button>
            )}

            {activePersona && (
              <button
                type="button"
                onClick={() => setPersonasOpen(true)}
                className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 py-1 text-[11px] font-medium"
              >
                <span>{activePersona.icon}</span>
                {activePersona.name}
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Command palette"
              title="Command Palette (⌘K)"
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)]"
            >
              <Command className="h-3.5 w-3.5" />
              <span>K</span>
            </button>

            <button
              type="button"
              onClick={() =>
                canvasArtifact ? setCanvasArtifact(null) : openBlankCanvas()
              }
              aria-label="Toggle Canvas"
              title={t.canvas}
              className={`rounded-lg p-2 transition hover:bg-[var(--bg-sidebar-hover)] ${
                canvasArtifact
                  ? "text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Code2 className="h-4.5 w-4.5" />
            </button>

            {activeChat && (
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Export conversation"
                    title="Export & Share"
                    className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
                  >
                    <Download className="h-4.5 w-4.5" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    className="z-50 min-w-[190px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 shadow-xl"
                  >
                    <DropdownMenu.Item
                      onSelect={() => {
                        const url = createShareableLink(activeChat);
                        void navigator.clipboard.writeText(url);
                        toast("Shareable read-only link copied!", "success");
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      <Share2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      Copy Shareable Link
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() => exportChatMarkdownFile(activeChat)}
                      className="cursor-pointer rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      Export Markdown (.md)
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() => exportChatJsonFile(activeChat)}
                      className="cursor-pointer rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      Export JSON (.json)
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() =>
                        exportAsPdf(
                          activeChat.title,
                          exportChatAsMarkdown(activeChat)
                        )
                      }
                      className="cursor-pointer rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      Export PDF (.pdf)
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() =>
                        exportAsDocx(
                          activeChat.title,
                          exportChatAsMarkdown(activeChat)
                        )
                      }
                      className="cursor-pointer rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      Export Word (.docx)
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            )}

            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label="Toggle color theme"
              title="Toggle light/dark theme"
              className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
            >
              <Sun className="hidden h-4.5 w-4.5 dark:block" />
              <Moon className="block h-4.5 w-4.5 dark:hidden" />
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={t.settings}
              title={t.settings}
              className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
            >
              <Settings className="h-4.5 w-4.5" />
            </button>
          </div>
        </header>

        {/* Scrollable Message Area */}
        <div className="relative flex-1 overflow-hidden">
          <div
            ref={scrollContainerRef}
            onScroll={handleScroll}
            className="h-full overflow-y-auto"
          >
            {!isHydrated ? (
              <div className={`mx-auto flex ${widthClass} flex-col gap-4 px-4 py-10`}>
                <div className="h-8 w-48 animate-pulse rounded-xl bg-[var(--bg-sidebar-hover)]" />
                <div className="h-24 w-full animate-pulse rounded-2xl bg-[var(--bg-sidebar-hover)]" />
                <div className="h-16 w-3/4 animate-pulse rounded-2xl bg-[var(--bg-sidebar-hover)]" />
              </div>
            ) : !activeChat || activeChat.messages.length === 0 ? (
              <div className={`mx-auto flex h-full ${widthClass} flex-col items-center justify-center px-4 py-8`}>
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-xs">
                  {activePersona ? (
                    <span className="text-2xl">{activePersona.icon}</span>
                  ) : (
                    <Sparkles className="h-6 w-6 text-[var(--accent-primary)]" />
                  )}
                </div>
                <p className="mb-1 text-xs font-medium text-[var(--text-muted)]">
                  {getTimeGreeting(settings.language)}
                </p>
                <h1 className="mb-7 text-center text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {activePersona ? activePersona.name : t.howCanIHelp}
                </h1>

                <div className="grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(activePersona?.starterPrompts?.length
                    ? activePersona.starterPrompts.map((p) => ({
                        icon: (
                          <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
                        ),
                        title: p.slice(0, 40),
                        prompt: p,
                      }))
                    : SUGGESTION_CHIPS
                  ).map((chip) => (
                    <button
                      key={chip.title}
                      type="button"
                      onClick={() => void sendMessage(chip.prompt)}
                      className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3.5 text-left transition hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      <span className="mt-0.5 shrink-0">{chip.icon}</span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--text-primary)]">
                          {chip.title}
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-xs text-[var(--text-muted)]">
                          {chip.prompt}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>

                {allChats.length > 0 && (
                  <div className="mt-6 w-full max-w-2xl">
                    <div className="mb-2 text-[11px] font-semibold text-[var(--text-muted)]">
                      Recent chats
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {allChats.slice(0, 4).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => selectChat(c.id)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
                        >
                          <MessageSquare className="h-3 w-3" />
                          <span className="max-w-[160px] truncate">{c.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className={`mx-auto flex w-full ${widthClass} flex-col gap-6 px-4 py-6 pb-10`}>
                {messageBlocks.map((block) => {
                  if (block.kind === "compare") {
                    const lastIdx = activeChat.messages.length - 1;
                    return (
                      <div
                        key={block.msgs[0].msg.id}
                        className="grid grid-cols-1 gap-4 lg:grid-cols-2"
                      >
                        {block.msgs.map(({ msg, idx }) => (
                          <div
                            key={msg.id}
                            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/40 p-4"
                          >
                            <ChatMessageItem
                              message={msg}
                              isStreaming={
                                idx >= lastIdx - block.msgs.length + 1 &&
                                isStreamingActiveChat
                              }
                              ttsSpeed={settings.ttsSpeed}
                              onRegenerate={(msgId) =>
                                regenerateResponse(activeChat.id, msgId)
                              }
                              onSwitchVersion={(msgId, dir) =>
                                switchMessageVersion(activeChat.id, msgId, dir)
                              }
                              onEditSubmit={(msgId, newContent) =>
                                editAndResubmit(activeChat.id, msgId, newContent)
                              }
                              onFeedback={(msgId, rating) =>
                                setFeedback(activeChat.id, msgId, rating)
                              }
                              onOpenInCanvas={openCodeInCanvas}
                              onRunPython={(code) => {
                                setPythonCode(code);
                                setPythonOpen(true);
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    );
                  }

                  const isLast = block.idx === activeChat.messages.length - 1;
                  return (
                    <ChatMessageItem
                      key={block.msg.id}
                      message={block.msg}
                      isStreaming={isLast && isStreamingActiveChat}
                      ttsSpeed={settings.ttsSpeed}
                      onRegenerate={(msgId) =>
                        regenerateResponse(activeChat.id, msgId)
                      }
                      onSwitchVersion={(msgId, dir) =>
                        switchMessageVersion(activeChat.id, msgId, dir)
                      }
                      onEditSubmit={(msgId, newContent) =>
                        editAndResubmit(activeChat.id, msgId, newContent)
                      }
                      onFeedback={(msgId, rating) =>
                        setFeedback(activeChat.id, msgId, rating)
                      }
                      onOpenInCanvas={openCodeInCanvas}
                      onRunPython={(code) => {
                        setPythonCode(code);
                        setPythonOpen(true);
                      }}
                      onOpenImageInStudio={(dataUrl) => {
                        setMediaEditorImage({
                          name: "edited-photo.jpg",
                          dataUrl,
                        });
                        setMediaEditorOpen(true);
                      }}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {isUserScrolledUp && activeChat && activeChat.messages.length > 0 && (
            <button
              type="button"
              onClick={() => scrollToBottom("smooth")}
              aria-label="Scroll to bottom"
              className="absolute bottom-3 left-1/2 z-20 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-md transition hover:bg-[var(--bg-sidebar-hover)]"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Composer */}
        <Composer
          isStreaming={isStreamingActiveChat}
          mode={mode}
          onModeChange={setMode}
          ragEnabled={ragEnabled}
          onToggleRag={() => setRagEnabled((v) => !v)}
          models={models}
          compareModels={compareModels}
          onChangeCompareModels={setCompareModels}
          language={settings.language}
          insertedPrompt={insertedPrompt}
          onInsertedPromptConsumed={() => setInsertedPrompt(null)}
          onSend={(text, attachments) => void sendMessage(text, attachments)}
          onStop={() => stopGenerating()}
          onOpenPrompts={() => setPromptsOpen(true)}
          onOpenPython={() => setPythonOpen(true)}
          onOpenImageGen={() => setImageGenOpen(true)}
          onOpenMediaEditor={(img) => {
            setMediaEditorImage(img ?? null);
            setMediaEditorOpen(true);
          }}
          editedImageToAttach={editedImageToAttach}
          onEditedImageConsumed={() => setEditedImageToAttach(null)}
          externalFiles={droppedFiles}
          onExternalFilesConsumed={() => setDroppedFiles(null)}
        />
      </div>

      {/* Canvas Split Pane */}
      {canvasArtifact && (
        <CanvasPanel
          artifact={canvasArtifact}
          onUpdateContent={(content, saveVersion) => {
            setCanvasArtifact((prev) => {
              if (!prev) return null;
              const versions = saveVersion
                ? [
                    ...prev.versions,
                    {
                      id: generateId(),
                      content,
                      createdAt: Date.now(),
                      label: new Date().toLocaleTimeString(),
                    },
                  ]
                : prev.versions;
              return { ...prev, content, versions, updatedAt: Date.now() };
            });
            if (saveVersion) toast("Saved Canvas snapshot", "success");
          }}
          onRestoreVersion={(versionId) => {
            setCanvasArtifact((prev) => {
              if (!prev) return null;
              const found = prev.versions.find((v) => v.id === versionId);
              return found ? { ...prev, content: found.content } : prev;
            });
          }}
          onClose={() => setCanvasArtifact(null)}
        />
      )}

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        models={models}
        memories={memories}
        onUpdateSettings={updateSettings}
        onAddMemory={(f) => {
          addMemoryFact(f);
          toast("Saved to Memory", "success");
        }}
        onDeleteMemory={removeMemoryFact}
      />

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        chats={allChats}
        models={models}
        onNewChat={createNewChat}
        onSelectChat={selectChat}
        onSelectModel={(m) => updateSettings({ model: m })}
        onSetMode={(m) => setMode(m)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenPrompts={() => setPromptsOpen(true)}
        onOpenProjects={() => setProjectsOpen(true)}
        onOpenPersonas={() => setPersonasOpen(true)}
        onOpenUsage={() => setUsageOpen(true)}
        onOpenCanvas={openBlankCanvas}
        onOpenPython={() => setPythonOpen(true)}
      />

      <ProjectsModal
        open={projectsOpen}
        onOpenChange={setProjectsOpen}
        projects={projects}
        activeProjectId={activeProjectId}
        onSelectProject={setActiveProjectId}
        onSaveProject={(p) => {
          saveProjectFolder(p);
          toast(`Project "${p.name}" saved`, "success");
        }}
        onDeleteProject={removeProjectFolder}
      />

      <PersonasModal
        open={personasOpen}
        onOpenChange={setPersonasOpen}
        personas={personas}
        activePersonaId={activePersonaId}
        onSelectPersona={setActivePersonaId}
        onSavePersona={(p) => {
          savePersonaItem(p);
          toast(`Persona "${p.name}" created`, "success");
        }}
        onDeletePersona={removePersonaItem}
      />

      <PromptsModal
        open={promptsOpen}
        onOpenChange={setPromptsOpen}
        prompts={prompts}
        onInsertPrompt={(text) => setInsertedPrompt(text)}
        onSavePrompt={(p) => {
          savePromptItem(p);
          toast("Prompt saved", "success");
        }}
        onDeletePrompt={removePromptItem}
      />

      <UsageModal
        open={usageOpen}
        onOpenChange={setUsageOpen}
        entries={usageEntries}
      />

      <ImageGenModal
        open={imageGenOpen}
        onOpenChange={setImageGenOpen}
        onGeneratedToChat={addGeneratedImageMessage}
      />

      <PythonSandboxModal
        open={pythonOpen}
        onOpenChange={setPythonOpen}
        initialCode={pythonCode}
        attachedFiles={attachedChatFiles}
      />

      <MediaEditorModal
        open={mediaEditorOpen}
        onOpenChange={setMediaEditorOpen}
        initialImage={mediaEditorImage}
        onSaveEditedImage={(att) => setEditedImageToAttach(att)}
      />
    </div>
  );
}
