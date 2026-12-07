"use client";

import React, { useMemo, useState } from "react";
import { Check, Code2, Copy, Download, Eye, History, X } from "lucide-react";
import { CanvasArtifact } from "@/types/chat";
import { downloadTextFile } from "@/lib/chat-utils";

interface CanvasPanelProps {
  artifact: CanvasArtifact;
  onUpdateContent: (content: string, saveVersion?: boolean) => void;
  onRestoreVersion: (versionId: string) => void;
  onClose: () => void;
}

export function CanvasPanel({
  artifact,
  onUpdateContent,
  onRestoreVersion,
  onClose,
}: CanvasPanelProps) {
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [copied, setCopied] = useState(false);

  const previewHtml = useMemo(() => {
    const lang = artifact.language.toLowerCase();
    if (lang === "html" || lang === "htm") {
      return artifact.content;
    }
    if (lang === "svg") {
      return `<!DOCTYPE html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#111;color:#fff;">${artifact.content}</body></html>`;
    }
    if (lang === "jsx" || lang === "tsx" || lang === "react") {
      const escaped = artifact.content.replace(/<\/script>/gi, "<\\/script>");
      return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <script src="https://unpkg.com/react@18/umd/react.production.min.js" crossorigin></script>
  <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js" crossorigin></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js" crossorigin></script>
  <style>body{font-family:system-ui,sans-serif;padding:16px;margin:0;background:#fff;color:#111;}</style>
</head>
<body>
  <div id="root"></div>
  <script type="text/babel">
    try {
      ${escaped}
      if (typeof App !== 'undefined') {
        ReactDOM.createRoot(document.getElementById('root')).render(<App />);
      }
    } catch (e) {
      document.getElementById('root').innerHTML = '<pre style="color:red">' + e.message + '</pre>';
    }
  </script>
</body>
</html>`;
    }
    return `<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif;padding:16px;white-space:pre-wrap;">${artifact.content
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")}</body></html>`;
  }, [artifact.content, artifact.language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(artifact.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <aside
      aria-label="Canvas workspace"
      className="fixed inset-0 z-40 flex flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-sidebar)] lg:static lg:w-[46%] lg:max-w-[680px]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
            {artifact.title}
          </div>
          <div className="text-[11px] font-mono text-[var(--text-muted)]">
            {artifact.language || "text"} · {artifact.versions.length} versions
          </div>
        </div>

        <div className="flex items-center gap-1">
          <div className="mr-1 flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-main)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab("edit")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                tab === "edit"
                  ? "bg-[var(--bg-sidebar-active)] font-medium text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setTab("preview")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 ${
                tab === "preview"
                  ? "bg-[var(--bg-sidebar-active)] font-medium text-[var(--text-primary)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </button>
          </div>

          <button
            type="button"
            onClick={() => onUpdateContent(artifact.content, true)}
            title="Save version snapshot"
            aria-label="Save version snapshot"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
          >
            <History className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleCopy}
            title="Copy content"
            aria-label="Copy content"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-500" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `${artifact.title.replace(/[^a-z0-9-_]+/gi, "_")}.${artifact.language || "txt"}`,
                artifact.content,
                "text/plain;charset=utf-8"
              )
            }
            title="Download file"
            aria-label="Download file"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
          >
            <Download className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close canvas"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Version bar */}
      {artifact.versions.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border-subtle)] px-4 py-1.5 text-[11px]">
          <span className="shrink-0 text-[var(--text-muted)]">Versions:</span>
          {artifact.versions.map((v, idx) => (
            <button
              key={v.id}
              type="button"
              onClick={() => onRestoreVersion(v.id)}
              className="shrink-0 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-main)] px-2 py-0.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              v{idx + 1} · {v.label}
            </button>
          ))}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-hidden bg-[var(--bg-main)]">
        {tab === "edit" ? (
          <textarea
            value={artifact.content}
            onChange={(e) => onUpdateContent(e.target.value, false)}
            aria-label="Canvas editor"
            spellCheck={false}
            className="h-full w-full resize-none bg-transparent p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] focus:outline-none"
          />
        ) : (
          <iframe
            title="Live sandboxed preview"
            sandbox="allow-scripts"
            srcDoc={previewHtml}
            className="h-full w-full border-0 bg-white"
          />
        )}
      </div>
    </aside>
  );
}
