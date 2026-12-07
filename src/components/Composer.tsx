"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  Brain,
  Columns2,
  Database,
  FileText,
  Globe,
  Image as ImageIcon,
  Link2,
  Mic,
  MicOff,
  Paperclip,
  SlidersHorizontal,
  Square,
  Telescope,
  Terminal,
  X,
} from "lucide-react";
import {
  Attachment,
  ChatMode,
  ImageAttachment,
  ModelInfo,
  PendingAttachment,
  UILanguage,
} from "@/types/chat";
import { formatFileSize, generateId, readFileAsDataUrl } from "@/lib/chat-utils";
import { extractVideoKeyframes } from "@/lib/video-frames";
import { TRANSLATIONS } from "@/lib/i18n";
import { useToast } from "./ToastProvider";

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ComposerProps {
  isStreaming: boolean;
  mode: ChatMode;
  onModeChange: (m: ChatMode) => void;
  ragEnabled: boolean;
  onToggleRag: () => void;
  models: ModelInfo[];
  compareModels: string[];
  onChangeCompareModels: (m: string[]) => void;
  language: UILanguage;
  insertedPrompt?: string | null;
  onInsertedPromptConsumed?: () => void;
  onSend: (content: string, attachments: Attachment[]) => void;
  onStop: () => void;
  onOpenPrompts: () => void;
  onOpenPython: () => void;
  onOpenImageGen: () => void;
  onOpenMediaEditor: (image?: { name: string; dataUrl: string }) => void;
  editedImageToAttach?: ImageAttachment | null;
  onEditedImageConsumed?: () => void;
  externalFiles?: FileList | null;
  onExternalFilesConsumed?: () => void;
}

const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

export function Composer({
  isStreaming,
  mode,
  onModeChange,
  ragEnabled,
  onToggleRag,
  models,
  compareModels,
  onChangeCompareModels,
  language,
  insertedPrompt,
  onInsertedPromptConsumed,
  onSend,
  onStop,
  onOpenPrompts,
  onOpenPython,
  onOpenImageGen,
  onOpenMediaEditor,
  editedImageToAttach,
  onEditedImageConsumed,
  externalFiles,
  onExternalFilesConsumed,
}: ComposerProps) {
  const { toast } = useToast();
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<PendingAttachment[]>([]);
  const [urlInputOpen, setUrlInputOpen] = useState(false);
  const [urlValue, setUrlValue] = useState("");
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [listening, setListening] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const t = TRANSLATIONS[language];

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    if (insertedPrompt) {
      setInput((prev) => (prev ? `${prev}\n${insertedPrompt}` : insertedPrompt));
      onInsertedPromptConsumed?.();
      textareaRef.current?.focus();
    }
  }, [insertedPrompt, onInsertedPromptConsumed]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  const processFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);

    for (const file of fileArray) {
      const id = generateId();
      const isImage =
        IMAGE_MIME_TYPES.has(file.type) ||
        /\.(png|jpe?g|webp)$/i.test(file.name);
      const isVideo =
        file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(file.name);

      if (isVideo) {
        setPending((prev) => [
          ...prev,
          {
            id,
            file,
            kind: "file",
            name: file.name,
            size: file.size,
            status: "uploading",
            progress: 40,
          },
        ]);
        try {
          const frames = await extractVideoKeyframes(file, 4);
          setPending((prev) => prev.filter((p) => p.id !== id));
          const frameItems: PendingAttachment[] = frames.map((f) => ({
            id: f.id,
            file,
            kind: "image",
            name: f.name,
            size: f.size,
            status: "ready",
            progress: 100,
            previewUrl: f.dataUrl,
            attachment: f,
          }));
          setPending((prev) => [...prev, ...frameItems]);
          toast(`Extracted ${frames.length} keyframes from ${file.name}`, "success");
        } catch (err) {
          setPending((prev) =>
            prev.map((p) =>
              p.id === id
                ? {
                    ...p,
                    status: "error",
                    error:
                      err instanceof Error ? err.message : "Video decode failed.",
                  }
                : p
            )
          );
        }
        continue;
      }

      if (isImage) {
        if (file.size > MAX_IMAGE_SIZE) {
          setPending((prev) => [
            ...prev,
            {
              id,
              file,
              kind: "image",
              name: file.name,
              size: file.size,
              status: "error",
              progress: 0,
              error: "Image exceeds 10 MB limit.",
            },
          ]);
          continue;
        }

        setPending((prev) => [
          ...prev,
          {
            id,
            file,
            kind: "image",
            name: file.name,
            size: file.size,
            status: "uploading",
            progress: 40,
          },
        ]);

        try {
          const dataUrl = await readFileAsDataUrl(file);
          const attachment: Attachment = {
            id,
            kind: "image",
            name: file.name,
            mimeType: file.type || "image/png",
            size: file.size,
            dataUrl,
          };
          setPending((prev) =>
            prev.map((p) =>
              p.id === id
                ? {
                    ...p,
                    status: "ready",
                    progress: 100,
                    previewUrl: dataUrl,
                    attachment,
                  }
                : p
            )
          );
        } catch (err) {
          setPending((prev) =>
            prev.map((p) =>
              p.id === id
                ? {
                    ...p,
                    status: "error",
                    error:
                      err instanceof Error ? err.message : "Failed to load image.",
                  }
                : p
            )
          );
        }
      } else {
        setPending((prev) => [
          ...prev,
          {
            id,
            file,
            kind: "file",
            name: file.name,
            size: file.size,
            status: "uploading",
            progress: 35,
          },
        ]);

        try {
          const formData = new FormData();
          formData.append("file", file);

          const res = await fetch("/api/upload", { method: "POST", body: formData });
          const data = (await res.json()) as {
            name?: string;
            mimeType?: string;
            size?: number;
            text?: string;
            truncated?: boolean;
            originalLength?: number;
            extractedLength?: number;
            error?: string;
          };

          if (!res.ok || !data.text) {
            setPending((prev) =>
              prev.map((p) =>
                p.id === id
                  ? {
                      ...p,
                      status: "error",
                      progress: 0,
                      error: data.error || `Failed to process "${file.name}".`,
                    }
                  : p
              )
            );
            continue;
          }

          const attachment: Attachment = {
            id,
            kind: "file",
            name: data.name || file.name,
            mimeType: data.mimeType || file.type || "text/plain",
            size: data.size ?? file.size,
            text: data.text,
            truncated: Boolean(data.truncated),
            originalLength: data.originalLength ?? data.text.length,
            extractedLength: data.extractedLength ?? data.text.length,
          };

          setPending((prev) =>
            prev.map((p) =>
              p.id === id
                ? { ...p, status: "ready", progress: 100, attachment }
                : p
            )
          );
        } catch {
          setPending((prev) =>
            prev.map((p) =>
              p.id === id
                ? {
                    ...p,
                    status: "error",
                    progress: 0,
                    error: `Network error uploading "${file.name}".`,
                  }
                : p
            )
          );
        }
      }
    }
  };

  useEffect(() => {
    if (editedImageToAttach) {
      const fakeFile = new File([], editedImageToAttach.name, {
        type: editedImageToAttach.mimeType,
      });
      setPending((prev) => [
        ...prev,
        {
          id: editedImageToAttach.id,
          file: fakeFile,
          kind: "image",
          name: editedImageToAttach.name,
          size: editedImageToAttach.size,
          status: "ready",
          progress: 100,
          previewUrl: editedImageToAttach.dataUrl,
          attachment: editedImageToAttach,
        },
      ]);
      onEditedImageConsumed?.();
    }
  }, [editedImageToAttach, onEditedImageConsumed]);

  useEffect(() => {
    if (externalFiles && externalFiles.length > 0) {
      void processFiles(externalFiles);
      onExternalFilesConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalFiles]);

  const handleFetchUrl = async () => {
    if (!urlValue.trim()) return;
    setFetchingUrl(true);
    try {
      const res = await fetch("/api/fetch-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: urlValue.trim() }),
      });
      const data = (await res.json()) as {
        kind?: string;
        title?: string;
        text?: string;
        error?: string;
      };
      if (!res.ok || !data.text) {
        toast(data.error || "Could not fetch URL.", "error");
        return;
      }
      const id = generateId();
      const fakeFile = new File([data.text], `${data.title || "webpage"}.txt`, {
        type: "text/plain",
      });
      const attachment: Attachment = {
        id,
        kind: "file",
        name: `${data.kind === "youtube" ? "YouTube" : "Web"}: ${data.title || urlValue}`,
        mimeType: "text/plain",
        size: data.text.length,
        text: data.text,
        truncated: false,
        originalLength: data.text.length,
        extractedLength: data.text.length,
      };
      setPending((prev) => [
        ...prev,
        {
          id,
          file: fakeFile,
          kind: "file",
          name: attachment.name,
          size: attachment.size,
          status: "ready",
          progress: 100,
          attachment,
        },
      ]);
      setUrlValue("");
      setUrlInputOpen(false);
      toast(`Attached ${data.kind === "youtube" ? "YouTube transcript" : "webpage"}`, "success");
    } catch {
      toast("Network error fetching URL.", "error");
    } finally {
      setFetchingUrl(false);
    }
  };

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      toast("Voice input is not supported in this browser.", "error");
      return;
    }
    const rec = new Rec();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = language === "hi" ? "hi-IN" : language === "pa" ? "pa-IN" : "en-US";
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const removePending = (id: string) => {
    setPending((prev) => prev.filter((p) => p.id !== id));
  };

  const hasUploading = pending.some((p) => p.status === "uploading");
  const readyAttachments = pending
    .filter((p) => p.status === "ready" && p.attachment)
    .map((p) => p.attachment!);

  const canSend =
    !isStreaming &&
    !hasUploading &&
    (input.trim().length > 0 || readyAttachments.length > 0);

  const handleSubmit = () => {
    if (!canSend) return;
    const text = input;
    const attachments = readyAttachments;
    setInput("");
    setPending([]);
    onSend(text, attachments);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === "file") {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      void processFiles(files);
    }
  };

  const toggleMode = (target: ChatMode) => {
    onModeChange(mode === target ? "standard" : target);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-3 sm:px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
      {/* Mode & Tools Bar */}
      <div className="mb-2 flex flex-wrap items-center gap-1.5 px-1">
        <button
          type="button"
          onClick={() => toggleMode("search")}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
            mode === "search"
              ? "border-sky-500 bg-sky-500/15 text-sky-500"
              : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)]"
          }`}
        >
          <Globe className="h-3 w-3" />
          {t.webSearch}
        </button>

        <button
          type="button"
          onClick={() => toggleMode("research")}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
            mode === "research"
              ? "border-purple-500 bg-purple-500/15 text-purple-500"
              : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)]"
          }`}
        >
          <Telescope className="h-3 w-3" />
          {t.deepResearch}
        </button>

        <button
          type="button"
          onClick={() => toggleMode("reasoning")}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
            mode === "reasoning"
              ? "border-amber-500 bg-amber-500/15 text-amber-500"
              : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)]"
          }`}
        >
          <Brain className="h-3 w-3" />
          {t.reasoning}
        </button>

        <button
          type="button"
          onClick={() => toggleMode("compare")}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
            mode === "compare"
              ? "border-emerald-500 bg-emerald-500/15 text-emerald-500"
              : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)]"
          }`}
        >
          <Columns2 className="h-3 w-3" />
          {t.compare}
        </button>

        <button
          type="button"
          onClick={onToggleRag}
          title="Index & search uploaded documents with NVIDIA embeddings"
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
            ragEnabled
              ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]"
              : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)]"
          }`}
        >
          <Database className="h-3 w-3" />
          {t.ragDocs}
        </button>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setUrlInputOpen((v) => !v)}
            title="Fetch webpage or YouTube transcript"
            aria-label="Fetch URL or YouTube"
            className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
          >
            <Link2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenMediaEditor()}
            title="Photo & Video Studio"
            aria-label="Open Photo & Video Studio"
            className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenImageGen}
            title={t.generateImage}
            aria-label={t.generateImage}
            className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
          >
            <ImageIcon className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenPython}
            title={t.codeInterpreter}
            aria-label={t.codeInterpreter}
            className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
          >
            <Terminal className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenPrompts}
            title={t.prompts}
            aria-label={t.prompts}
            className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
          >
            <BookOpen className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compare model selector */}
      {mode === "compare" && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-2 text-[11px]">
          <span className="font-medium text-[var(--text-secondary)]">
            Compare models (2–3):
          </span>
          {models.slice(0, 8).map((m) => {
            const active = compareModels.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  if (active) {
                    if (compareModels.length > 2) {
                      onChangeCompareModels(compareModels.filter((x) => x !== m.id));
                    }
                  } else if (compareModels.length < 3) {
                    onChangeCompareModels([...compareModels, m.id]);
                  }
                }}
                className={`rounded-lg px-2 py-0.5 transition ${
                  active
                    ? "bg-[var(--accent-primary)] text-white"
                    : "border border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {m.name}
              </button>
            );
          })}
        </div>
      )}

      {/* URL / YouTube fetcher */}
      {urlInputOpen && (
        <div className="mb-2 flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-2">
          <Link2 className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          <input
            type="url"
            value={urlValue}
            onChange={(e) => setUrlValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleFetchUrl();
              }
            }}
            placeholder="Paste article or YouTube link to attach..."
            className="flex-1 bg-transparent text-xs text-[var(--text-primary)] focus:outline-none"
          />
          <button
            type="button"
            disabled={fetchingUrl || !urlValue.trim()}
            onClick={() => void handleFetchUrl()}
            className="rounded-lg bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
          >
            {fetchingUrl ? "Fetching..." : "Fetch"}
          </button>
        </div>
      )}

      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2.5 shadow-sm transition-colors focus-within:border-[var(--border-strong)]">
        {pending.length > 0 && (
          <div className="mb-2.5 flex flex-wrap gap-2 px-1">
            {pending.map((item) => {
              if (item.kind === "image" && item.previewUrl && item.status === "ready") {
                return (
                  <div
                    key={item.id}
                    className="group relative h-16 w-16 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.previewUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onOpenMediaEditor({
                          name: item.name,
                          dataUrl: item.previewUrl!,
                        })
                      }
                      aria-label={`Edit ${item.name}`}
                      title="Edit photo"
                      className="absolute bottom-1 left-1 rounded-full bg-black/75 p-1 text-white transition hover:bg-black"
                    >
                      <SlidersHorizontal className="h-2.5 w-2.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removePending(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="absolute top-1 right-1 rounded-full bg-black/70 p-0.5 text-white transition hover:bg-black"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={item.id}
                  className={`flex max-w-[260px] items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs ${
                    item.status === "error"
                      ? "border-red-500/40 bg-red-500/10 text-red-500"
                      : "border-[var(--border-subtle)] bg-[var(--bg-main)] text-[var(--text-primary)]"
                  }`}
                >
                  {item.status === "error" ? (
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
                  ) : (
                    <FileText className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{item.name}</div>
                    {item.status === "uploading" && (
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                        <div
                          className="h-full bg-[var(--accent-primary)] transition-all"
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    )}
                    {item.status === "ready" && item.attachment?.kind === "file" && (
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {formatFileSize(item.size)}
                        {item.attachment.truncated
                          ? ` · truncated to ${item.attachment.extractedLength.toLocaleString()} chars`
                          : ""}
                      </div>
                    )}
                    {item.status === "error" && (
                      <div className="truncate text-[10px] text-red-500" title={item.error}>
                        {item.error}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => removePending(item.id)}
                    aria-label={`Remove ${item.name}`}
                    className="rounded-full p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-end gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".png,.jpg,.jpeg,.webp,.mp4,.webm,.mov,.pdf,.docx,.xlsx,.xls,.pptx,.zip,.txt,.md,.csv,.json,.js,.ts,.tsx,.jsx,.py,.go,.rs,.java,.c,.cpp,.html,.css,.sql,.yaml,.yml,.xml,.log"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                void processFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach files, images, or videos (max 15 MB)"
            title="Attach files (max 15 MB)"
            className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
          >
            <Paperclip className="h-4.5 w-4.5" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={handlePaste}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={t.messagePlaceholder}
            aria-label="Message input"
            className="max-h-[200px] min-h-[36px] flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-6 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />

          <button
            type="button"
            onClick={toggleVoiceInput}
            aria-label={listening ? "Stop voice input" : "Voice input"}
            title={listening ? "Stop listening" : "Voice input"}
            className={`mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
              listening
                ? "bg-red-500/15 text-red-500 animate-pulse"
                : "text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>

          {isStreaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop generating"
              title="Stop generating"
              className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--text-primary)] text-[var(--bg-main)] transition hover:opacity-85"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!canSend}
              onClick={handleSubmit}
              aria-label="Send message"
              title="Send message"
              className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--text-primary)] text-[var(--bg-main)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-25"
            >
              <ArrowUp className="h-4.5 w-4.5 stroke-[2.25]" />
            </button>
          )}
        </div>
      </div>

      <p className="mt-1.5 text-center text-[11px] text-[var(--text-muted)]">
        Max 15 MB per file · Press{" "}
        <kbd className="rounded border border-[var(--border-subtle)] px-1 font-mono text-[10px]">
          ⌘K
        </kbd>{" "}
        for Command Palette
      </p>
    </div>
  );
}
