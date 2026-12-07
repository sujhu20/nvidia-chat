"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ArrowDown,
  Code2,
  Download,
  FileSearch,
  Lightbulb,
  Menu,
  Moon,
  PanelLeftOpen,
  Settings,
  Sparkles,
  SquarePen,
  Sun,
  Upload,
} from "lucide-react";
import { useChatApp } from "@/hooks/useChatApp";
import {
  downloadTextFile,
  exportChatAsJson,
  exportChatAsMarkdown,
} from "@/lib/chat-utils";
import { Sidebar } from "./Sidebar";
import { ModelPicker } from "./ModelPicker";
import { ChatMessageItem } from "./ChatMessageItem";
import { Composer } from "./Composer";
import { SettingsModal } from "./SettingsModal";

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
    icon: <Sparkles className="h-4 w-4 text-[#76b900]" />,
    title: "Compare REST vs GraphQL",
    prompt:
      "Compare REST and GraphQL in a concise Markdown table with pros, cons, and best use cases.",
  },
  {
    icon: <FileSearch className="h-4 w-4 text-purple-500" />,
    title: "Debug a React useEffect",
    prompt:
      "How do I prevent race conditions in React useEffect when fetching data on search input changes?",
  },
];

export function ChatApp() {
  const {
    chats,
    activeChat,
    activeChatId,
    settings,
    isHydrated,
    models,
    modelsLoading,
    modelsError,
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
  } = useChatApp();

  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Drag-and-drop state
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const dragDepthRef = useRef(0);
  const [droppedFiles, setDroppedFiles] = useState<FileList | null>(null);

  // Smart auto-scroll
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [isUserScrolledUp, setIsUserScrolledUp] = useState(false);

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

  // Reset scroll state when switching chats
  useEffect(() => {
    const id = requestAnimationFrame(() => scrollToBottom("auto"));
    return () => cancelAnimationFrame(id);
  }, [activeChatId, scrollToBottom]);

  // Auto-scroll during streaming if user hasn't scrolled up
  const lastMsgContent =
    activeChat?.messages[activeChat.messages.length - 1]?.content ?? "";
  useEffect(() => {
    if (!isUserScrolledUp) {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [activeChat?.messages.length, lastMsgContent, isUserScrolledUp]);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current += 1;
    if (e.dataTransfer?.types.includes("Files")) {
      setIsDraggingOver(true);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingOver(false);
    if (e.dataTransfer?.files?.length) {
      setDroppedFiles(e.dataTransfer.files);
    }
  };

  const toggleQuickTheme = () => {
    const isCurrentlyDark = document.documentElement.classList.contains("dark");
    updateSettings({ theme: isCurrentlyDark ? "light" : "dark" });
  };

  return (
    <div
      className="relative flex h-dvh w-full overflow-hidden bg-[var(--bg-main)] text-[var(--text-primary)]"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Drag-and-drop overlay */}
      {isDraggingOver && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-[#76b900] bg-[var(--bg-elevated)] px-10 py-8 shadow-2xl">
            <Upload className="h-10 w-10 text-[#76b900]" />
            <p className="text-base font-semibold text-[var(--text-primary)]">
              Drop files or images to attach
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Images (PNG/JPG/WEBP), PDF, DOCX, TXT, MD, CSV, and code files
            </p>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <Sidebar
        chats={chats}
        activeChatId={activeChatId}
        streamingChatIds={streamingChatIds}
        isDesktopOpen={isDesktopSidebarOpen}
        isMobileOpen={isMobileSidebarOpen}
        onToggleDesktop={() => setIsDesktopSidebarOpen((v) => !v)}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onNewChat={createNewChat}
        onSelectChat={selectChat}
        onRenameChat={renameChat}
        onDeleteChat={deleteChat}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border-subtle)]/60 px-3 sm:px-4">
          <div className="flex items-center gap-1.5">
            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop open sidebar button (only when collapsed) */}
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
                  aria-label="New chat"
                  title="New chat"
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
          </div>

          <div className="flex items-center gap-1">
            {activeChat && (
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Export conversation"
                    title="Export conversation"
                    className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
                  >
                    <Download className="h-4.5 w-4.5" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end"
                    className="z-50 min-w-[170px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 shadow-xl"
                  >
                    <DropdownMenu.Item
                      onSelect={() =>
                        downloadTextFile(
                          `${activeChat.title.replace(/[^a-z0-9-_]+/gi, "_")}.md`,
                          exportChatAsMarkdown(activeChat),
                          "text/markdown;charset=utf-8"
                        )
                      }
                      className="cursor-pointer rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      Export as Markdown (.md)
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() =>
                        downloadTextFile(
                          `${activeChat.title.replace(/[^a-z0-9-_]+/gi, "_")}.json`,
                          exportChatAsJson(activeChat),
                          "application/json;charset=utf-8"
                        )
                      }
                      className="cursor-pointer rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      Export as JSON (.json)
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
              aria-label="Open settings"
              title="Settings"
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
              <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10">
                <div className="h-8 w-48 animate-pulse rounded-xl bg-[var(--bg-sidebar-hover)]" />
                <div className="h-24 w-full animate-pulse rounded-2xl bg-[var(--bg-sidebar-hover)]" />
                <div className="h-16 w-3/4 animate-pulse rounded-2xl bg-[var(--bg-sidebar-hover)]" />
              </div>
            ) : !activeChat || activeChat.messages.length === 0 ? (
              <div className="mx-auto flex h-full max-w-3xl flex-col items-center justify-center px-4 py-8">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-xs">
                  <Sparkles className="h-6 w-6 text-[#76b900]" />
                </div>
                <h1 className="mb-8 text-center text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                  How can I help you today?
                </h1>

                <div className="grid w-full max-w-2xl grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {SUGGESTION_CHIPS.map((chip) => (
                    <button
                      key={chip.title}
                      type="button"
                      onClick={() => sendMessage(chip.prompt)}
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
              </div>
            ) : (
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 pb-10">
                {activeChat.messages.map((msg, idx) => {
                  const isLast = idx === activeChat.messages.length - 1;
                  return (
                    <ChatMessageItem
                      key={msg.id}
                      message={msg}
                      isStreaming={isLast && isStreamingActiveChat}
                      onRegenerate={(msgId) =>
                        regenerateResponse(activeChat.id, msgId)
                      }
                      onEditSubmit={(msgId, newContent) =>
                        editAndResubmit(activeChat.id, msgId, newContent)
                      }
                      onFeedback={(msgId, rating) =>
                        setFeedback(activeChat.id, msgId, rating)
                      }
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Floating Scroll to Bottom button */}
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
          onSend={(text, attachments) => sendMessage(text, attachments)}
          onStop={() => stopGenerating()}
          externalFiles={droppedFiles}
          onExternalFilesConsumed={() => setDroppedFiles(null)}
        />
      </div>

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        settings={settings}
        models={models}
        onUpdateSettings={updateSettings}
      />
    </div>
  );
}
