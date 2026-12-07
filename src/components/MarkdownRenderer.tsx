"use client";

import React, { useEffect, useId, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import DOMPurify from "dompurify";
import { Check, Code2, Copy, Play } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
  onOpenInCanvas?: (code: string, language: string) => void;
  onRunPython?: (code: string) => void;
}

function extractTextFromNode(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextFromNode).join("");
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextFromNode(node.props.children);
  }
  return "";
}

function MermaidDiagram({ chart }: { chart: string }) {
  const reactId = useId().replace(/:/g, "");
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        const isDark =
          document.documentElement.classList.contains("dark") ||
          document.documentElement.classList.contains("amoled");
        mermaid.initialize({
          startOnLoad: false,
          theme: isDark ? "dark" : "default",
          securityLevel: "strict",
        });
        const rendered = await mermaid.render(`mmd-${reactId}`, chart);
        if (!cancelled) {
          const clean = DOMPurify.sanitize(rendered.svg, {
            USE_PROFILES: { svg: true, svgFilters: true },
          });
          setSvg(clean);
          setError(null);
        }
      } catch {
        if (!cancelled) {
          setError("Diagram syntax pending or invalid.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chart, reactId]);

  if (error || !svg) {
    return (
      <pre className="my-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[#0d1117] p-3.5 font-mono text-xs text-zinc-300">
        {chart}
      </pre>
    );
  }

  return (
    <div
      className="my-3 flex justify-center overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

function CodeBlock({
  children,
  onOpenInCanvas,
  onRunPython,
}: {
  children?: React.ReactNode;
  onOpenInCanvas?: (code: string, language: string) => void;
  onRunPython?: (code: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  let language = "text";
  if (React.isValidElement<{ className?: string }>(children)) {
    const className = children.props.className || "";
    const match = /language-([\w-]+)/.exec(className);
    if (match?.[1]) {
      language = match[1];
    }
  }

  const rawCode = extractTextFromNode(children).replace(/\n$/, "");

  if (language.toLowerCase() === "mermaid") {
    return <MermaidDiagram chart={rawCode} />;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/10 bg-[#0d1117] text-[#e6edf3]">
      <div className="sticky top-0 z-10 flex items-center justify-between bg-[#161b22] px-3.5 py-2 text-xs text-zinc-400">
        <span className="font-mono lowercase">{language}</span>
        <div className="flex items-center gap-1">
          {language.toLowerCase() === "python" && onRunPython && (
            <button
              type="button"
              onClick={() => onRunPython(rawCode)}
              aria-label="Run Python"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-emerald-400 transition hover:bg-white/10"
            >
              <Play className="h-3 w-3" />
              <span>Run</span>
            </button>
          )}
          {onOpenInCanvas && (
            <button
              type="button"
              onClick={() => onOpenInCanvas(rawCode, language)}
              aria-label="Open in Canvas"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Canvas</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy code"
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-zinc-300 transition hover:bg-white/10 hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
      <div className="overflow-x-auto p-3.5 text-[13.5px] leading-relaxed">
        <pre className="m-0 bg-transparent p-0 font-mono">{children}</pre>
      </div>
    </div>
  );
}

function isSafeHref(href?: string): boolean {
  if (!href) return false;
  if (href.startsWith("/") || href.startsWith("#")) return true;
  try {
    const parsed = new URL(href);
    return (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
    );
  } catch {
    return false;
  }
}

export const MarkdownRenderer = React.memo(function MarkdownRenderer({
  content,
  onOpenInCanvas,
  onRunPython,
}: MarkdownRendererProps) {
  return (
    <div className="markdown-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[
          rehypeKatex,
          [rehypeHighlight, { detect: true, ignoreMissing: true }],
        ]}
        components={{
          pre({ children }) {
            return (
              <CodeBlock
                onOpenInCanvas={onOpenInCanvas}
                onRunPython={onRunPython}
              >
                {children}
              </CodeBlock>
            );
          },
          table({ children }) {
            return (
              <div className="my-3 overflow-x-auto rounded-lg border border-[var(--border-subtle)]">
                <table>{children}</table>
              </div>
            );
          },
          a({ href, children }) {
            if (!isSafeHref(href)) {
              return <span>{children}</span>;
            }
            return (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
