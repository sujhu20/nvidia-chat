"use client";

import React, { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  BarChart3,
  BookOpen,
  Brain,
  Code2,
  Columns2,
  FolderKanban,
  Globe,
  MessageSquare,
  Search,
  Settings,
  Sparkles,
  SquarePen,
  Terminal,
  Telescope,
} from "lucide-react";
import { ChatMode, ChatSession, ModelInfo } from "@/types/chat";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chats: ChatSession[];
  models: ModelInfo[];
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onSelectModel: (modelId: string) => void;
  onSetMode: (mode: ChatMode) => void;
  onOpenSettings: () => void;
  onOpenPrompts: () => void;
  onOpenProjects: () => void;
  onOpenPersonas: () => void;
  onOpenUsage: () => void;
  onOpenCanvas: () => void;
  onOpenPython: () => void;
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  sublabel?: string;
  icon: React.ReactNode;
  action: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  chats,
  models,
  onNewChat,
  onSelectChat,
  onSelectModel,
  onSetMode,
  onOpenSettings,
  onOpenPrompts,
  onOpenProjects,
  onOpenPersonas,
  onOpenUsage,
  onOpenCanvas,
  onOpenPython,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const items = useMemo<PaletteItem[]>(() => {
    const closeAndRun = (fn: () => void) => () => {
      onOpenChange(false);
      setQuery("");
      fn();
    };

    const actions: PaletteItem[] = [
      {
        id: "new-chat",
        group: "Actions",
        label: "New chat",
        sublabel: "Start a fresh conversation",
        icon: <SquarePen className="h-4 w-4" />,
        action: closeAndRun(onNewChat),
      },
      {
        id: "mode-search",
        group: "Modes",
        label: "Toggle Web Search mode",
        sublabel: "Search the web with numbered citations",
        icon: <Globe className="h-4 w-4 text-sky-500" />,
        action: closeAndRun(() => onSetMode("search")),
      },
      {
        id: "mode-research",
        group: "Modes",
        label: "Toggle Deep Research mode",
        sublabel: "Multi-step research with progress timeline",
        icon: <Telescope className="h-4 w-4 text-purple-500" />,
        action: closeAndRun(() => onSetMode("research")),
      },
      {
        id: "mode-reasoning",
        group: "Modes",
        label: "Toggle Reasoning mode",
        sublabel: "Use reasoning model with Thinking panel",
        icon: <Brain className="h-4 w-4 text-amber-500" />,
        action: closeAndRun(() => onSetMode("reasoning")),
      },
      {
        id: "mode-compare",
        group: "Modes",
        label: "Toggle Compare mode",
        sublabel: "Send prompt to multiple models side-by-side",
        icon: <Columns2 className="h-4 w-4 text-emerald-500" />,
        action: closeAndRun(() => onSetMode("compare")),
      },
      {
        id: "open-canvas",
        group: "Tools",
        label: "Open Canvas / Artifacts",
        sublabel: "Edit code & docs with live preview",
        icon: <Code2 className="h-4 w-4" />,
        action: closeAndRun(onOpenCanvas),
      },
      {
        id: "open-python",
        group: "Tools",
        label: "Open Python Sandbox (Pyodide)",
        sublabel: "Run Python & analyze CSV/Excel in browser",
        icon: <Terminal className="h-4 w-4" />,
        action: closeAndRun(onOpenPython),
      },
      {
        id: "open-prompts",
        group: "Tools",
        label: "Prompt Library",
        sublabel: "Browse and insert saved prompt templates",
        icon: <BookOpen className="h-4 w-4" />,
        action: closeAndRun(onOpenPrompts),
      },
      {
        id: "open-projects",
        group: "Tools",
        label: "Projects",
        sublabel: "Folders with shared files & instructions",
        icon: <FolderKanban className="h-4 w-4" />,
        action: closeAndRun(onOpenProjects),
      },
      {
        id: "open-personas",
        group: "Tools",
        label: "Custom Personas",
        sublabel: "Switch or create specialized AI assistants",
        icon: <Sparkles className="h-4 w-4" />,
        action: closeAndRun(onOpenPersonas),
      },
      {
        id: "open-usage",
        group: "Tools",
        label: "Usage Dashboard",
        sublabel: "View token usage and response latency",
        icon: <BarChart3 className="h-4 w-4" />,
        action: closeAndRun(onOpenUsage),
      },
      {
        id: "open-settings",
        group: "Tools",
        label: "Settings & Memory",
        sublabel: "Models, theme, accent, language, memory",
        icon: <Settings className="h-4 w-4" />,
        action: closeAndRun(onOpenSettings),
      },
    ];

    const chatItems: PaletteItem[] = chats.slice(0, 12).map((c) => ({
      id: `chat-${c.id}`,
      group: "Chats",
      label: c.title,
      sublabel: `${c.messages.length} messages`,
      icon: <MessageSquare className="h-4 w-4 text-[var(--text-muted)]" />,
      action: closeAndRun(() => onSelectChat(c.id)),
    }));

    const modelItems: PaletteItem[] = models.slice(0, 12).map((m) => ({
      id: `model-${m.id}`,
      group: "Models",
      label: m.name,
      sublabel: m.id,
      icon: <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />,
      action: closeAndRun(() => onSelectModel(m.id)),
    }));

    const all = [...actions, ...chatItems, ...modelItems];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        (i.sublabel && i.sublabel.toLowerCase().includes(q)) ||
        i.group.toLowerCase().includes(q)
    );
  }, [
    chats,
    models,
    query,
    onNewChat,
    onOpenCanvas,
    onOpenChange,
    onOpenPersonas,
    onOpenProjects,
    onOpenPrompts,
    onOpenPython,
    onOpenSettings,
    onOpenUsage,
    onSelectChat,
    onSelectModel,
    onSetMode,
  ]);

  const clampedIndex = Math.min(selectedIndex, Math.max(0, items.length - 1));

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setQuery("");
          setSelectedIndex(0);
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-[15%] left-1/2 z-50 w-[92vw] max-w-xl -translate-x-1/2 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl focus:outline-none">
          <Dialog.Title className="sr-only">Command Palette</Dialog.Title>
          <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3">
            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setSelectedIndex((i) => Math.min(i + 1, items.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setSelectedIndex((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter" && items[clampedIndex]) {
                  e.preventDefault();
                  items[clampedIndex].action();
                }
              }}
              placeholder="Search chats, models, or run a command..."
              aria-label="Command palette search"
              className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <kbd className="hidden sm:inline-block rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              ESC
            </kbd>
          </div>

          <div className="max-h-[380px] overflow-y-auto p-2 space-y-1">
            {items.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                No matching commands or chats.
              </div>
            ) : (
              items.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition ${
                    idx === clampedIndex
                      ? "bg-[var(--bg-sidebar-active)]"
                      : "hover:bg-[var(--bg-sidebar-hover)]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0">{item.icon}</span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {item.label}
                      </div>
                      {item.sublabel && (
                        <div className="truncate text-[11px] text-[var(--text-muted)]">
                          {item.sublabel}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-[var(--bg-main)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                    {item.group}
                  </span>
                </button>
              ))
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
