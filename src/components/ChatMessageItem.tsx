"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  Pencil,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { ChatMessage, FeedbackRating } from "@/types/chat";
import { formatFileSize } from "@/lib/chat-utils";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface ChatMessageItemProps {
  message: ChatMessage;
  isStreaming: boolean;
  onRegenerate: (messageId: string) => void;
  onEditSubmit: (messageId: string, newContent: string) => void;
  onFeedback: (messageId: string, rating: FeedbackRating) => void;
}

export function ChatMessageItem({
  message,
  isStreaming,
  onRegenerate,
  onEditSubmit,
  onFeedback,
}: ChatMessageItemProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  if (message.role === "user") {
    return (
      <div className="group flex w-full justify-end">
        <div className="flex max-w-[85%] sm:max-w-[75%] flex-col items-end gap-1.5">
          {/* Attachments */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) =>
                att.kind === "image" ? (
                  <div
                    key={att.id}
                    className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={att.dataUrl}
                      alt={att.name}
                      className="max-h-56 max-w-[260px] object-cover"
                    />
                  </div>
                ) : (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-[#76b900]" />
                    <div className="min-w-0">
                      <div className="max-w-[180px] truncate font-medium text-[var(--text-primary)]">
                        {att.name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {formatFileSize(att.size)}
                        {att.truncated ? " · truncated" : ""}
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {/* Message text or inline editor */}
          {isEditing ? (
            <div className="w-full min-w-[260px] sm:min-w-[420px] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-composer)] p-3">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                autoFocus
                aria-label="Edit message"
                className="w-full resize-y bg-transparent text-[15px] text-[var(--text-primary)] focus:outline-none"
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setIsEditing(false);
                    setDraft(message.content);
                  }
                }}
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(false);
                    setDraft(message.content);
                  }}
                  className="rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!draft.trim()}
                  onClick={() => {
                    setIsEditing(false);
                    onEditSubmit(message.id, draft);
                  }}
                  className="rounded-full bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-medium text-[var(--bg-main)] disabled:opacity-40"
                >
                  Send
                </button>
              </div>
            </div>
          ) : (
            message.content && (
              <div className="rounded-3xl bg-[var(--bg-user-bubble)] px-4 py-2.5 text-[15px] leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words">
                {message.content}
              </div>
            )
          )}

          {/* Hover actions for user message */}
          {!isEditing && !isStreaming && (
            <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
              {message.content && (
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy message"
                  title="Copy"
                  className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setDraft(message.content);
                  setIsEditing(true);
                }}
                aria-label="Edit message"
                title="Edit"
                className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Assistant message
  const showThinking = isStreaming && !message.content && !message.error;

  return (
    <div className="group flex w-full items-start gap-3 sm:gap-4">
      <div
        aria-hidden="true"
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[#76b900]"
      >
        <Sparkles className="h-3.5 w-3.5" />
      </div>

      <div className="min-w-0 flex-1 space-y-2">
        {showThinking ? (
          <div
            aria-label="Assistant is thinking"
            className="flex h-7 items-center gap-1.5"
          >
            <span
              className="thinking-dot h-2 w-2 rounded-full bg-[var(--text-muted)]"
              style={{ animationDelay: "0ms" }}
            />
            <span
              className="thinking-dot h-2 w-2 rounded-full bg-[var(--text-muted)]"
              style={{ animationDelay: "180ms" }}
            />
            <span
              className="thinking-dot h-2 w-2 rounded-full bg-[var(--text-muted)]"
              style={{ animationDelay: "360ms" }}
            />
          </div>
        ) : (
          <>
            {message.content && <MarkdownRenderer content={message.content} />}

            {message.error && (
              <div
                role="alert"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{message.error.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onRegenerate(message.id)}
                  className="inline-flex shrink-0 items-center gap-1.5 self-start sm:self-auto rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 transition hover:bg-red-500/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry
                </button>
              </div>
            )}
          </>
        )}

        {/* Action bar below assistant message */}
        {!isStreaming && (message.content || message.error) && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[var(--text-muted)]">
            {message.content && (
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy response"
                title="Copy"
                className="rounded-lg p-1.5 transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onRegenerate(message.id)}
              aria-label="Regenerate response"
              title="Regenerate"
              className="rounded-lg p-1.5 transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onFeedback(message.id, "up")}
              aria-label="Good response"
              title="Good response"
              className={`rounded-lg p-1.5 transition hover:bg-[var(--bg-sidebar-hover)] ${
                message.feedback === "up"
                  ? "text-emerald-500"
                  : "hover:text-[var(--text-primary)]"
              }`}
            >
              <ThumbsUp className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onFeedback(message.id, "down")}
              aria-label="Bad response"
              title="Bad response"
              className={`rounded-lg p-1.5 transition hover:bg-[var(--bg-sidebar-hover)] ${
                message.feedback === "down"
                  ? "text-red-500"
                  : "hover:text-[var(--text-primary)]"
              }`}
            >
              <ThumbsDown className="h-4 w-4" />
            </button>

            {message.model && (
              <span className="ml-2 font-mono text-[11px] text-[var(--text-muted)]">
                {message.model}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
