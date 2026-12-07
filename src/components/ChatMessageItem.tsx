"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  AlertTriangle,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ChatMessage, FeedbackRating } from "@/types/chat";
import { downloadTextFile, formatFileSize } from "@/lib/chat-utils";
import { exportAsDocx, exportAsPdf } from "@/lib/export-utils";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface ChatMessageItemProps {
  message: ChatMessage;
  isStreaming: boolean;
  ttsSpeed: number;
  onRegenerate: (messageId: string) => void;
  onSwitchVersion: (messageId: string, direction: -1 | 1) => void;
  onEditSubmit: (messageId: string, newContent: string) => void;
  onFeedback: (messageId: string, rating: FeedbackRating) => void;
  onOpenInCanvas: (code: string, language: string) => void;
  onRunPython: (code: string) => void;
  onOpenImageInStudio?: (dataUrl: string) => void;
}

export function ChatMessageItem({
  message,
  isStreaming,
  ttsSpeed,
  onRegenerate,
  onSwitchVersion,
  onEditSubmit,
  onFeedback,
  onOpenInCanvas,
  onRunPython,
  onOpenImageInStudio,
}: ChatMessageItemProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [thinkingOpen, setThinkingOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const toggleSpeak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      message.content.replace(/[#*`]/g, "")
    );
    utterance.rate = ttsSpeed;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  if (message.role === "user") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        className="group flex w-full justify-end"
      >
        <div className="flex max-w-[85%] sm:max-w-[75%] flex-col items-end gap-1.5">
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
                    <FileText className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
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
      </motion.div>
    );
  }

  const showThinkingDots =
    isStreaming &&
    !message.content &&
    !message.reasoning &&
    !message.researchSteps?.length &&
    !message.error;

  const totalVersions = message.versions?.length ?? 0;
  const activeVersion = (message.activeVersionIndex ?? totalVersions - 1) + 1;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      className="group flex w-full items-start gap-3 sm:gap-4"
    >
      <div
        aria-hidden="true"
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--accent-primary)]"
      >
        <Sparkles className="h-3.5 w-3.5" />
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        {/* Deep Research Timeline */}
        {message.researchSteps && message.researchSteps.length > 0 && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-3 text-xs space-y-1.5">
            <div className="font-semibold text-[var(--text-secondary)]">
              Deep Research Timeline
            </div>
            {message.researchSteps.map((step) => (
              <div key={step.id} className="flex items-start gap-2">
                {step.status === "active" ? (
                  <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-primary)]" />
                ) : (
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                )}
                <div className="min-w-0">
                  <div className="text-[var(--text-primary)]">{step.label}</div>
                  {step.detail && (
                    <div className="truncate text-[11px] text-[var(--text-muted)]">
                      {step.detail}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Collapsible Reasoning / Thinking Panel */}
        {message.reasoning && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
            <button
              type="button"
              onClick={() => setThinkingOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Brain className="h-3.5 w-3.5 text-amber-500" />
                {isStreaming && !message.content
                  ? "Thinking..."
                  : "View reasoning process"}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  thinkingOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {thinkingOpen && (
              <div className="border-t border-[var(--border-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)] whitespace-pre-wrap">
                {message.reasoning}
              </div>
            )}
          </div>
        )}

        {/* Thinking shimmer dots */}
        {showThinkingDots ? (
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
            {message.content && (
              <MarkdownRenderer
                content={message.content}
                onOpenInCanvas={onOpenInCanvas}
                onRunPython={onRunPython}
              />
            )}

            {/* Generated Images */}
            {message.generatedImages && message.generatedImages.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-1">
                {message.generatedImages.map((src, i) => (
                  <div
                    key={i}
                    className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt="Generated artwork"
                      className="max-h-80 rounded-xl object-contain"
                    />
                    <div className="mt-2 flex gap-2">
                      <a
                        href={src}
                        download={`nvidia-image-${i + 1}.png`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-sidebar-hover)]"
                      >
                        <Download className="h-3 w-3" />
                        Download
                      </a>
                      {onOpenImageInStudio && (
                        <button
                          type="button"
                          onClick={() => onOpenImageInStudio(src)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-sidebar-hover)]"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          Edit in Studio
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Web Citations */}
            {message.citations && message.citations.length > 0 && (
              <div className="pt-1">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                  <Globe className="h-3 w-3" />
                  Sources
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {message.citations.map((c) => (
                    <a
                      key={c.index}
                      href={c.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-[240px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                    >
                      <span className="font-mono font-semibold text-[var(--accent-primary)]">
                        [{c.index}]
                      </span>
                      {c.favicon && (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={c.favicon}
                          alt=""
                          className="h-3 w-3 shrink-0 rounded-xs"
                        />
                      )}
                      <span className="truncate">{c.title}</span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-60" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* RAG Document Citations */}
            {message.ragCitations && message.ragCitations.length > 0 && (
              <div className="pt-1">
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                  <BookOpen className="h-3 w-3" />
                  Document References
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {message.ragCitations.map((r, i) => (
                    <span
                      key={i}
                      title={r.excerpt}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                    >
                      <FileText className="h-3 w-3 text-[var(--accent-primary)]" />
                      {r.section}
                    </span>
                  ))}
                </div>
              </div>
            )}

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

        {/* Action bar */}
        {!isStreaming && (message.content || message.error) && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5 text-[var(--text-muted)]">
            {totalVersions > 1 && (
              <div className="mr-1 inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] px-1 py-0.5 text-[11px]">
                <button
                  type="button"
                  disabled={activeVersion <= 1}
                  onClick={() => onSwitchVersion(message.id, -1)}
                  aria-label="Previous version"
                  className="p-0.5 disabled:opacity-30"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1 font-mono">
                  {activeVersion}/{totalVersions}
                </span>
                <button
                  type="button"
                  disabled={activeVersion >= totalVersions}
                  onClick={() => onSwitchVersion(message.id, 1)}
                  aria-label="Next version"
                  className="p-0.5 disabled:opacity-30"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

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
              title="Regenerate (creates new branch)"
              className="rounded-lg p-1.5 transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            {message.content && (
              <button
                type="button"
                onClick={toggleSpeak}
                aria-label={speaking ? "Stop reading aloud" : "Read aloud"}
                title={speaking ? "Stop reading" : "Read aloud"}
                className={`rounded-lg p-1.5 transition hover:bg-[var(--bg-sidebar-hover)] ${
                  speaking ? "text-[var(--accent-primary)]" : "hover:text-[var(--text-primary)]"
                }`}
              >
                {speaking ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
            )}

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

            {message.content && (
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <button
                    type="button"
                    aria-label="Export answer"
                    title="Export answer"
                    className="rounded-lg p-1.5 transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="start"
                    className="z-50 min-w-[150px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 shadow-xl"
                  >
                    <DropdownMenu.Item
                      onSelect={() => exportAsPdf("AI Answer", message.content)}
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      Export PDF (.pdf)
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() => exportAsDocx("AI Answer", message.content)}
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      Export Word (.docx)
                    </DropdownMenu.Item>
                    <DropdownMenu.Item
                      onSelect={() =>
                        downloadTextFile(
                          "answer.md",
                          message.content,
                          "text/markdown;charset=utf-8"
                        )
                      }
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                    >
                      Export Markdown (.md)
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            )}

            {message.model && (
              <span className="ml-2 font-mono text-[11px] text-[var(--text-muted)]">
                {message.model}
              </span>
            )}
            {message.metrics && (
              <span className="ml-1 font-mono text-[11px] text-[var(--text-muted)]">
                · ~{message.metrics.tokens} tok · {(message.metrics.latencyMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
