"use client";

import React, { useMemo, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, Eye, RefreshCw, Search, Sparkles } from "lucide-react";
import { ModelInfo } from "@/types/chat";

interface ModelPickerProps {
  models: ModelInfo[];
  selectedModel: string;
  onSelectModel: (modelId: string) => void;
  loading?: boolean;
  error?: string | null;
  onRefresh?: () => void;
}

export function ModelPicker({
  models,
  selectedModel,
  onSelectModel,
  loading,
  error,
  onRefresh,
}: ModelPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const current = useMemo(
    () =>
      models.find((m) => m.id === selectedModel) ?? {
        id: selectedModel,
        name: selectedModel.split("/").pop() || selectedModel,
        isVision: false,
      },
    [models, selectedModel]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) =>
        m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)
    );
  }, [models, query]);

  return (
    <DropdownMenu.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Select model"
          className="inline-flex max-w-[240px] sm:max-w-[320px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-sidebar-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-nvidia)]"
        >
          <span className="truncate">{current.name}</span>
          {current.isVision && (
            <span
              title="Vision-capable model"
              className="inline-flex items-center rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400"
            >
              Vision
            </span>
          )}
          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className="z-50 w-[310px] sm:w-[360px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 shadow-xl"
        >
          <div className="mb-2 flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-2.5 py-1.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Search NVIDIA NIM models..."
              aria-label="Search models"
              className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            {onRefresh && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  onRefresh();
                }}
                title="Refresh models"
                aria-label="Refresh models"
                className="rounded p-1 text-[var(--text-muted)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
              </button>
            )}
          </div>

          {error && (
            <div className="mb-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-600 dark:text-amber-400">
              {error} Showing fallback models.
            </div>
          )}

          <div className="max-h-[320px] overflow-y-auto space-y-0.5 pr-0.5">
            {filtered.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                No matching models found.
              </div>
            ) : (
              filtered.map((model) => {
                const isSelected = model.id === selectedModel;
                return (
                  <DropdownMenu.Item
                    key={model.id}
                    onSelect={() => onSelectModel(model.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-sm outline-none transition ${
                      isSelected
                        ? "bg-[var(--bg-sidebar-active)] font-medium"
                        : "hover:bg-[var(--bg-sidebar-hover)]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#76b900]" />
                        <span className="truncate text-[13px] text-[var(--text-primary)]">
                          {model.name}
                        </span>
                        {model.isVision && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            <Eye className="h-2.5 w-2.5" />
                            Vision
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate pl-5 font-mono text-[11px] text-[var(--text-muted)]">
                        {model.id}
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-[var(--text-primary)]" />
                    )}
                  </DropdownMenu.Item>
                );
              })
            )}
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
