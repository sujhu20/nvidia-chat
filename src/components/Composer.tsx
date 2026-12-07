"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  FileText,
  Paperclip,
  Square,
  X,
} from "lucide-react";
import { Attachment, PendingAttachment } from "@/types/chat";
import { formatFileSize, generateId, readFileAsDataUrl } from "@/lib/chat-utils";

interface ComposerProps {
  isStreaming: boolean;
  onSend: (content: string, attachments: Attachment[]) => void;
  onStop: () => void;
  externalFiles?: FileList | null;
  onExternalFilesConsumed?: () => void;
}

const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB

export function Composer({
  isStreaming,
  onSend,
  onStop,
  externalFiles,
  onExternalFilesConsumed,
}: ComposerProps) {
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<PendingAttachment[]>([]);
  const [uploadBannerError, setUploadBannerError] = useState<string | null>(
    null
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-focus on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  // Auto-grow textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  const processFiles = async (files: FileList | File[]) => {
    setUploadBannerError(null);
    const fileArray = Array.from(files);

    for (const file of fileArray) {
      const id = generateId();
      const isImage =
        IMAGE_MIME_TYPES.has(file.type) ||
        /\.(png|jpe?g|webp)$/i.test(file.name);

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
                      err instanceof Error
                        ? err.message
                        : "Failed to load image.",
                  }
                : p
            )
          );
        }
      } else {
        // Document / code file -> upload to /api/upload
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

          const res = await fetch("/api/upload", {
            method: "POST",
            body: formData,
          });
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
    if (externalFiles && externalFiles.length > 0) {
      void processFiles(externalFiles);
      onExternalFilesConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalFiles]);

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
    setUploadBannerError(null);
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

  return (
    <div className="mx-auto w-full max-w-3xl px-3 sm:px-4 pb-4 pt-2">
      {uploadBannerError && (
        <div className="mb-2 flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
          <span>{uploadBannerError}</span>
          <button
            type="button"
            onClick={() => setUploadBannerError(null)}
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-composer)] px-3 py-2.5 shadow-sm transition-colors focus-within:border-[var(--border-strong)]">
        {/* Attachment Previews */}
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
                    <FileText className="h-4 w-4 shrink-0 text-[#76b900]" />
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{item.name}</div>
                    {item.status === "uploading" && (
                      <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                        <div
                          className="h-full bg-[#76b900] transition-all"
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

        {/* Input Row */}
        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.md,.csv,.docx,.json,.js,.ts,.tsx,.jsx,.py,.go,.rs,.java,.c,.cpp,.html,.css,.sql,.yaml,.yml,.xml,.log"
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
            aria-label="Attach files or images"
            title="Attach files or images"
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
            placeholder="Message NVIDIA Chat..."
            aria-label="Message input"
            className="max-h-[200px] min-h-[36px] flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-6 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />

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

      <p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
        Powered by NVIDIA NIM API. AI responses can be inaccurate — verify important details.
      </p>
    </div>
  );
}
