"use client";

import React, { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  BarChart3,
  BookOpen,
  FolderKanban,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  Persona,
  ProjectFolder,
  PromptTemplate,
  UsageEntry,
} from "@/types/chat";
import { generateId } from "@/lib/chat-utils";

/* ---------------- Projects Modal ---------------- */
export function ProjectsModal({
  open,
  onOpenChange,
  projects,
  activeProjectId,
  onSelectProject,
  onSaveProject,
  onDeleteProject,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: ProjectFolder[];
  activeProjectId: string | null;
  onSelectProject: (id: string | null) => void;
  onSaveProject: (p: ProjectFolder) => void;
  onDeleteProject: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [instructions, setInstructions] = useState("");

  const handleCreate = () => {
    if (!name.trim()) return;
    const project: ProjectFolder = {
      id: generateId(),
      name: name.trim(),
      instructions: instructions.trim(),
      files: [],
      createdAt: Date.now(),
    };
    onSaveProject(project);
    onSelectProject(project.id);
    setName("");
    setInstructions("");
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xl focus:outline-none">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-[var(--accent-primary)]" />
              <Dialog.Title className="text-base font-semibold">
                Projects
              </Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-4 space-y-3">
            <button
              type="button"
              onClick={() => {
                onSelectProject(null);
                onOpenChange(false);
              }}
              className={`w-full rounded-xl border px-3 py-2 text-left text-xs font-medium ${
                activeProjectId === null
                  ? "border-[var(--accent-primary)] bg-[var(--bg-sidebar-active)]"
                  : "border-[var(--border-subtle)] hover:bg-[var(--bg-sidebar-hover)]"
              }`}
            >
              All Chats (No active project filter)
            </button>

            {projects.map((p) => (
              <div
                key={p.id}
                className={`flex items-start justify-between gap-2 rounded-xl border p-3 ${
                  activeProjectId === p.id
                    ? "border-[var(--accent-primary)] bg-[var(--bg-sidebar-active)]"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectProject(p.id);
                    onOpenChange(false);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-sm font-medium">{p.name}</div>
                  {p.instructions && (
                    <div className="mt-0.5 line-clamp-2 text-xs text-[var(--text-muted)]">
                      {p.instructions}
                    </div>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteProject(p.id)}
                  aria-label={`Delete ${p.name}`}
                  className="rounded p-1 text-[var(--text-muted)] hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                Create New Project
              </div>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Project name (e.g. Q4 Product Launch)"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-xs focus:outline-none"
              />
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Custom project instructions applied to all chats in this folder..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-2.5 text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCreate}
                disabled={!name.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Project
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ---------------- Personas Modal ---------------- */
export function PersonasModal({
  open,
  onOpenChange,
  personas,
  activePersonaId,
  onSelectPersona,
  onSavePersona,
  onDeletePersona,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  personas: Persona[];
  activePersonaId: string | null;
  onSelectPersona: (id: string | null) => void;
  onSavePersona: (p: Persona) => void;
  onDeletePersona: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("🤖");
  const [systemPrompt, setSystemPrompt] = useState("");

  const handleCreate = () => {
    if (!name.trim() || !systemPrompt.trim()) return;
    const p: Persona = {
      id: generateId(),
      name: name.trim(),
      icon: icon.trim() || "🤖",
      description: systemPrompt.trim().slice(0, 70),
      systemPrompt: systemPrompt.trim(),
      starterPrompts: [],
      isBuiltin: false,
    };
    onSavePersona(p);
    onSelectPersona(p.id);
    setName("");
    setSystemPrompt("");
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xl focus:outline-none">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
              <Dialog.Title className="text-base font-semibold">
                Custom Personas / GPTs
              </Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                onSelectPersona(null);
                onOpenChange(false);
              }}
              className={`w-full rounded-xl border px-3 py-2 text-left text-xs font-medium ${
                activePersonaId === null
                  ? "border-[var(--accent-primary)] bg-[var(--bg-sidebar-active)]"
                  : "border-[var(--border-subtle)] hover:bg-[var(--bg-sidebar-hover)]"
              }`}
            >
              Default Assistant (No persona override)
            </button>

            {personas.map((p) => (
              <div
                key={p.id}
                className={`flex items-start justify-between gap-2 rounded-xl border p-3 ${
                  activePersonaId === p.id
                    ? "border-[var(--accent-primary)] bg-[var(--bg-sidebar-active)]"
                    : "border-[var(--border-subtle)]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectPersona(p.id);
                    onOpenChange(false);
                  }}
                  className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                >
                  <span className="text-lg">{p.icon}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{p.name}</div>
                    <div className="line-clamp-2 text-xs text-[var(--text-muted)]">
                      {p.description}
                    </div>
                  </div>
                </button>
                {!p.isBuiltin && (
                  <button
                    type="button"
                    onClick={() => onDeletePersona(p.id)}
                    aria-label={`Delete ${p.name}`}
                    className="rounded p-1 text-[var(--text-muted)] hover:text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}

            <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                Create Custom Persona
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  placeholder="🤖"
                  className="w-14 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-2 py-2 text-center text-sm focus:outline-none"
                />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Persona name"
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-xs focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
                placeholder="System instructions for this persona..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-2.5 text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCreate}
                disabled={!name.trim() || !systemPrompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Persona
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ---------------- Prompt Library Modal ---------------- */
export function PromptsModal({
  open,
  onOpenChange,
  prompts,
  onInsertPrompt,
  onSavePrompt,
  onDeletePrompt,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prompts: PromptTemplate[];
  onInsertPrompt: (text: string) => void;
  onSavePrompt: (p: PromptTemplate) => void;
  onDeletePrompt: (id: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("General");
  const [content, setContent] = useState("");

  const handleSave = () => {
    if (!title.trim() || !content.trim()) return;
    onSavePrompt({
      id: generateId(),
      title: title.trim(),
      category: category.trim() || "General",
      content: content.trim(),
      createdAt: Date.now(),
    });
    setTitle("");
    setContent("");
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xl focus:outline-none">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[var(--accent-primary)]" />
              <Dialog.Title className="text-base font-semibold">
                Prompt Library
              </Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-4 space-y-2.5">
            {prompts.map((p) => (
              <div
                key={p.id}
                className="flex items-start justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    onInsertPrompt(p.content);
                    onOpenChange(false);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{p.title}</span>
                    <span className="rounded bg-[var(--bg-main)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                      {p.category}
                    </span>
                  </div>
                  <div className="mt-1 line-clamp-2 text-xs text-[var(--text-muted)]">
                    {p.content}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePrompt(p.id)}
                  aria-label={`Delete ${p.title}`}
                  className="rounded p-1 text-[var(--text-muted)] hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                Save New Template
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Title"
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-xs focus:outline-none"
                />
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Category"
                  className="w-28 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-xs focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Prompt template text..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-2.5 text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSave}
                disabled={!title.trim() || !content.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Save Prompt
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ---------------- Usage Dashboard Modal ---------------- */
export function UsageModal({
  open,
  onOpenChange,
  entries,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entries: UsageEntry[];
}) {
  const stats = useMemo(() => {
    const totalTokens = entries.reduce((acc, e) => acc + e.tokens, 0);
    const avgLatency =
      entries.length > 0
        ? Math.round(
            entries.reduce((acc, e) => acc + e.latencyMs, 0) / entries.length
          )
        : 0;
    const byModel = new Map<string, { count: number; tokens: number }>();
    for (const e of entries) {
      const prev = byModel.get(e.model) ?? { count: 0, tokens: 0 };
      byModel.set(e.model, {
        count: prev.count + 1,
        tokens: prev.tokens + e.tokens,
      });
    }
    return {
      totalTokens,
      totalRequests: entries.length,
      avgLatency,
      models: Array.from(byModel.entries()).sort(
        (a, b) => b[1].tokens - a[1].tokens
      ),
    };
  }, [entries]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xl focus:outline-none">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[var(--accent-primary)]" />
              <Dialog.Title className="text-base font-semibold">
                Usage Dashboard
              </Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Requests</div>
              <div className="mt-1 text-lg font-semibold">
                {stats.totalRequests}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Est. Tokens</div>
              <div className="mt-1 text-lg font-semibold">
                {stats.totalTokens.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3">
              <div className="text-[11px] text-[var(--text-muted)]">Avg Latency</div>
              <div className="mt-1 text-lg font-semibold">
                {(stats.avgLatency / 1000).toFixed(1)}s
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="text-xs font-medium text-[var(--text-secondary)]">
              By Model
            </div>
            {stats.models.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                No usage recorded yet.
              </div>
            ) : (
              stats.models.map(([model, info]) => (
                <div
                  key={model}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs"
                >
                  <span className="truncate font-mono">{model}</span>
                  <span className="shrink-0 text-[var(--text-muted)]">
                    {info.count} req · {info.tokens.toLocaleString()} tok
                  </span>
                </div>
              ))
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/* ---------------- Image Generation Modal ---------------- */
export function ImageGenModal({
  open,
  onOpenChange,
  onGeneratedToChat,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGeneratedToChat: (prompt: string, imageUrl: string, model: string) => void;
}) {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [modelUsed, setModelUsed] = useState("");

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = (await res.json()) as {
        imageUrl?: string;
        model?: string;
        error?: string;
      };
      if (!res.ok || !data.imageUrl) {
        setError(data.error || "Image generation failed.");
        return;
      }
      setResultUrl(data.imageUrl);
      setModelUsed(data.model || "nvidia/image");
    } catch {
      setError("Network error generating image.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xl focus:outline-none">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-[var(--accent-primary)]" />
              <Dialog.Title className="text-base font-semibold">
                Generate Image (NVIDIA NIM)
              </Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-4 space-y-3">
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the image you want to generate..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3 text-sm focus:outline-none"
            />
            <button
              type="button"
              disabled={loading || !prompt.trim()}
              onClick={handleGenerate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {loading ? "Generating..." : "Generate Image"}
            </button>

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-500">
                {error}
              </div>
            )}

            {resultUrl && (
              <div className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resultUrl}
                  alt={prompt}
                  className="w-full rounded-xl border border-[var(--border-subtle)]"
                />
                <div className="flex gap-2">
                  <a
                    href={resultUrl}
                    download="nvidia-generated.png"
                    className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium"
                  >
                    Download PNG
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      onGeneratedToChat(prompt, resultUrl, modelUsed);
                      onOpenChange(false);
                    }}
                    className="rounded-lg bg-[var(--text-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-main)]"
                  >
                    Insert into Chat
                  </button>
                </div>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
