"use client";

import React, { useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Download, Loader2, Play, Terminal, X } from "lucide-react";
import { FileAttachment } from "@/types/chat";

interface PyodideInterface {
  runPythonAsync: (code: string) => Promise<unknown>;
  loadPackage: (packages: string | string[]) => Promise<void>;
  FS: {
    writeFile: (path: string, data: string | Uint8Array) => void;
    mkdirTree: (path: string) => void;
  };
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInterface>;
  }
}

interface PythonSandboxModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialCode?: string;
  attachedFiles: FileAttachment[];
}

export function PythonSandboxModal({
  open,
  onOpenChange,
  initialCode,
  attachedFiles,
}: PythonSandboxModalProps) {
  const [code, setCode] = useState(
    initialCode ||
      `import sys
print("Python ready:", sys.version.split()[0])
# Uploaded files in this chat are mounted at /data/<filename>
`
  );
  const [prevInitial, setPrevInitial] = useState(initialCode);
  if (initialCode && initialCode !== prevInitial) {
    setPrevInitial(initialCode);
    setCode(initialCode);
  }

  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState<string>("");
  const [output, setOutput] = useState<string>("");
  const [chartImages, setChartImages] = useState<string[]>([]);
  const pyodideRef = useRef<PyodideInterface | null>(null);

  const ensurePyodide = async (): Promise<PyodideInterface> => {
    if (pyodideRef.current) return pyodideRef.current;
    setStatus("Loading Pyodide Python runtime...");
    if (!window.loadPyodide) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src =
          "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Failed to load Pyodide CDN."));
        document.head.appendChild(script);
      });
    }
    const pyodide = await window.loadPyodide!({
      indexURL: "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/",
    });
    pyodideRef.current = pyodide;
    return pyodide;
  };

  const runCode = async () => {
    setRunning(true);
    setOutput("");
    setChartImages([]);
    try {
      const pyodide = await ensurePyodide();

      // Mount attached chat files into /data/
      pyodide.FS.mkdirTree("/data");
      for (const f of attachedFiles) {
        pyodide.FS.writeFile(`/data/${f.name}`, f.text);
      }

      if (/\b(matplotlib|pyplot|plt)\b/.test(code)) {
        setStatus("Loading matplotlib...");
        await pyodide.loadPackage(["matplotlib"]);
      }
      if (/\b(pandas|pd)\b/.test(code)) {
        setStatus("Loading pandas...");
        await pyodide.loadPackage(["pandas"]);
      }
      if (/\b(numpy|np)\b/.test(code)) {
        setStatus("Loading numpy...");
        await pyodide.loadPackage(["numpy"]);
      }

      setStatus("Running...");
      const wrapped = `
import io, sys, base64
_stdout = io.StringIO()
_stderr = io.StringIO()
sys.stdout = _stdout
sys.stderr = _stderr
_charts = []

try:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    _orig_show = plt.show
    def _capture_show(*args, **kwargs):
        buf = io.BytesIO()
        plt.savefig(buf, format="png", bbox_inches="tight", dpi=140)
        buf.seek(0)
        _charts.append(base64.b64encode(buf.read()).decode("ascii"))
        plt.close()
    plt.show = _capture_show
except Exception:
    pass

${code
  .split("\n")
  .map((l) => l)
  .join("\n")}

import json as _json
_json.dumps({"stdout": _stdout.getvalue(), "stderr": _stderr.getvalue(), "charts": _charts})
`;
      const raw = await pyodide.runPythonAsync(wrapped);
      const parsed = JSON.parse(String(raw)) as {
        stdout: string;
        stderr: string;
        charts: string[];
      };
      const combined = [parsed.stdout, parsed.stderr ? `STDERR:\n${parsed.stderr}` : ""]
        .filter(Boolean)
        .join("\n");
      setOutput(combined || "(No output)");
      setChartImages(
        parsed.charts.map((b64) => `data:image/png;base64,${b64}`)
      );
      setStatus("Done");
    } catch (err) {
      setOutput(err instanceof Error ? err.message : String(err));
      setStatus("Error");
    } finally {
      setRunning(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-[94vw] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] shadow-2xl focus:outline-none">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[var(--accent-primary)]" />
              <Dialog.Title className="text-sm font-semibold text-[var(--text-primary)]">
                Python Code Interpreter (Pyodide Sandbox)
              </Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close Python sandbox"
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {attachedFiles.length > 0 && (
              <div className="text-xs text-[var(--text-muted)]">
                Mounted files in <code className="font-mono">/data/</code>:{" "}
                {attachedFiles.map((f) => f.name).join(", ")}
              </div>
            )}

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={10}
              spellCheck={false}
              aria-label="Python code editor"
              className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[#0d1117] p-3.5 font-mono text-[13px] leading-relaxed text-[#e6edf3] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
            />

            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-muted)]">{status}</span>
              <button
                type="button"
                disabled={running}
                onClick={runCode}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {running ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                {running ? "Running..." : "Run Python"}
              </button>
            </div>

            {output && (
              <pre className="max-h-56 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3 font-mono text-xs text-[var(--text-primary)] whitespace-pre-wrap">
                {output}
              </pre>
            )}

            {chartImages.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {chartImages.map((src, idx) => (
                  <div
                    key={idx}
                    className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-white p-2"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`Chart ${idx + 1}`} className="w-full" />
                    <a
                      href={src}
                      download={`chart-${idx + 1}.png`}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-white"
                    >
                      <Download className="h-3 w-3" />
                      Download PNG
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
