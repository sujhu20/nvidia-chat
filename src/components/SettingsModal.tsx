"use client";

import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Slider from "@radix-ui/react-slider";
import {
  Brain,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import {
  AccentColor,
  ChatSettings,
  ChatWidth,
  DEFAULT_SETTINGS,
  FontSize,
  MemoryFact,
  ModelInfo,
  ThemeMode,
  UILanguage,
} from "@/types/chat";

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: ChatSettings;
  models: ModelInfo[];
  memories: MemoryFact[];
  onUpdateSettings: (partial: Partial<ChatSettings>) => void;
  onAddMemory: (fact: string) => void;
  onDeleteMemory: (id: string) => void;
}

export function SettingsModal({
  open,
  onOpenChange,
  settings,
  models,
  memories,
  onUpdateSettings,
  onAddMemory,
  onDeleteMemory,
}: SettingsModalProps) {
  const [tab, setTab] = useState<"general" | "appearance" | "memory">("general");
  const [newFact, setNewFact] = useState("");

  const themes: Array<{ value: ThemeMode; label: string; icon: React.ReactNode }> = [
    { value: "light", label: "Light", icon: <Sun className="h-3.5 w-3.5" /> },
    { value: "dark", label: "Dark", icon: <Moon className="h-3.5 w-3.5" /> },
    { value: "amoled", label: "AMOLED", icon: <Sparkles className="h-3.5 w-3.5" /> },
    { value: "system", label: "System", icon: <Monitor className="h-3.5 w-3.5" /> },
  ];

  const accents: Array<{ value: AccentColor; label: string; swatch: string }> = [
    { value: "nvidia", label: "NVIDIA", swatch: "bg-[#76b900]" },
    { value: "blue", label: "Ocean", swatch: "bg-[#2563eb]" },
    { value: "violet", label: "Violet", swatch: "bg-[#7c3aed]" },
  ];

  const languages: Array<{ value: UILanguage; label: string }> = [
    { value: "en", label: "English" },
    { value: "hi", label: "हिन्दी (Hindi)" },
    { value: "pa", label: "ਪੰਜਾਬੀ (Punjabi)" },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[92vw] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xl focus:outline-none">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <Dialog.Title className="text-lg font-semibold text-[var(--text-primary)]">
              Settings
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close settings"
                className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          {/* Tabs */}
          <div className="mt-3 flex gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-1 text-xs">
            {(["general", "appearance", "memory"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`flex-1 rounded-lg py-1.5 font-medium capitalize transition ${
                  tab === t
                    ? "bg-[var(--bg-sidebar-active)] text-[var(--text-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {tab === "general" && (
            <div className="mt-5 space-y-5">
              <div>
                <label
                  htmlFor="settings-model"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Default Model
                </label>
                <select
                  id="settings-model"
                  value={settings.model}
                  onChange={(e) => onUpdateSettings({ model: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    Temperature
                  </span>
                  <span className="font-mono text-[var(--text-primary)]">
                    {settings.temperature.toFixed(2)}
                  </span>
                </div>
                <Slider.Root
                  value={[settings.temperature]}
                  min={0}
                  max={2}
                  step={0.05}
                  onValueChange={([v]) => onUpdateSettings({ temperature: v })}
                  aria-label="Temperature"
                  className="relative flex h-5 w-full touch-none items-center select-none"
                >
                  <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--border-strong)]">
                    <Slider.Range className="absolute h-full rounded-full bg-[var(--accent-primary)]" />
                  </Slider.Track>
                  <Slider.Thumb className="block h-4 w-4 rounded-full border border-[var(--border-strong)] bg-white shadow focus:outline-none" />
                </Slider.Root>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    Top P
                  </span>
                  <span className="font-mono text-[var(--text-primary)]">
                    {settings.topP.toFixed(2)}
                  </span>
                </div>
                <Slider.Root
                  value={[settings.topP]}
                  min={0.05}
                  max={1}
                  step={0.05}
                  onValueChange={([v]) => onUpdateSettings({ topP: v })}
                  aria-label="Top P"
                  className="relative flex h-5 w-full touch-none items-center select-none"
                >
                  <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--border-strong)]">
                    <Slider.Range className="absolute h-full rounded-full bg-[var(--accent-primary)]" />
                  </Slider.Track>
                  <Slider.Thumb className="block h-4 w-4 rounded-full border border-[var(--border-strong)] bg-white shadow focus:outline-none" />
                </Slider.Root>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    Max Tokens
                  </span>
                  <span className="font-mono text-[var(--text-primary)]">
                    {settings.maxTokens}
                  </span>
                </div>
                <Slider.Root
                  value={[settings.maxTokens]}
                  min={256}
                  max={16384}
                  step={256}
                  onValueChange={([v]) => onUpdateSettings({ maxTokens: v })}
                  aria-label="Max Tokens"
                  className="relative flex h-5 w-full touch-none items-center select-none"
                >
                  <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--border-strong)]">
                    <Slider.Range className="absolute h-full rounded-full bg-[var(--accent-primary)]" />
                  </Slider.Track>
                  <Slider.Thumb className="block h-4 w-4 rounded-full border border-[var(--border-strong)] bg-white shadow focus:outline-none" />
                </Slider.Root>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    Read-Aloud Speed (TTS)
                  </span>
                  <span className="font-mono text-[var(--text-primary)]">
                    {settings.ttsSpeed.toFixed(2)}x
                  </span>
                </div>
                <Slider.Root
                  value={[settings.ttsSpeed]}
                  min={0.75}
                  max={2}
                  step={0.25}
                  onValueChange={([v]) => onUpdateSettings({ ttsSpeed: v })}
                  aria-label="Read aloud speed"
                  className="relative flex h-5 w-full touch-none items-center select-none"
                >
                  <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--border-strong)]">
                    <Slider.Range className="absolute h-full rounded-full bg-[var(--accent-primary)]" />
                  </Slider.Track>
                  <Slider.Thumb className="block h-4 w-4 rounded-full border border-[var(--border-strong)] bg-white shadow focus:outline-none" />
                </Slider.Root>
              </div>

              <div>
                <label
                  htmlFor="settings-system-prompt"
                  className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
                >
                  System Prompt
                </label>
                <textarea
                  id="settings-system-prompt"
                  rows={3}
                  value={settings.systemPrompt}
                  onChange={(e) =>
                    onUpdateSettings({ systemPrompt: e.target.value })
                  }
                  className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                />
              </div>
            </div>
          )}

          {tab === "appearance" && (
            <div className="mt-5 space-y-5">
              <div>
                <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                  Theme
                </label>
                <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-1">
                  {themes.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => onUpdateSettings({ theme: t.value })}
                      className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium transition ${
                        settings.theme === t.value
                          ? "bg-[var(--bg-sidebar-active)] text-[var(--text-primary)] shadow-xs"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {t.icon}
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                  Accent Color
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {accents.map((a) => (
                    <button
                      key={a.value}
                      type="button"
                      onClick={() => onUpdateSettings({ accent: a.value })}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2 text-xs font-medium transition ${
                        settings.accent === a.value
                          ? "border-[var(--accent-primary)] bg-[var(--bg-sidebar-active)]"
                          : "border-[var(--border-subtle)]"
                      }`}
                    >
                      <span className={`h-3 w-3 rounded-full ${a.swatch}`} />
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                    Font Size
                  </label>
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-1 text-xs">
                    {(["sm", "md", "lg"] as FontSize[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onUpdateSettings({ fontSize: sz })}
                        className={`rounded-lg py-1.5 uppercase ${
                          settings.fontSize === sz
                            ? "bg-[var(--bg-sidebar-active)] font-semibold"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                    Chat Width
                  </label>
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-1 text-xs">
                    {(["compact", "standard", "wide"] as ChatWidth[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => onUpdateSettings({ chatWidth: w })}
                        className={`rounded-lg py-1.5 capitalize ${
                          settings.chatWidth === w
                            ? "bg-[var(--bg-sidebar-active)] font-semibold"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {w === "compact" ? "Sm" : w === "standard" ? "Md" : "Lg"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                  Interface Language
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {languages.map((l) => (
                    <button
                      key={l.value}
                      type="button"
                      onClick={() => onUpdateSettings({ language: l.value })}
                      className={`rounded-xl border py-2 text-xs font-medium transition ${
                        settings.language === l.value
                          ? "border-[var(--accent-primary)] bg-[var(--bg-sidebar-active)]"
                          : "border-[var(--border-subtle)]"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "memory" && (
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3">
                <div className="flex items-center gap-2.5">
                  <Brain className="h-4 w-4 text-[var(--accent-primary)]" />
                  <div>
                    <div className="text-sm font-medium">Persistent Memory</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Say &quot;remember ...&quot; in chat or add facts below.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ memoryEnabled: !settings.memoryEnabled })
                  }
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    settings.memoryEnabled
                      ? "bg-[var(--accent-primary)] text-white"
                      : "bg-[var(--bg-sidebar-hover)] text-[var(--text-secondary)]"
                  }`}
                >
                  {settings.memoryEnabled ? "On" : "Off"}
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newFact}
                  onChange={(e) => setNewFact(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newFact.trim()) {
                      onAddMemory(newFact);
                      setNewFact("");
                    }
                  }}
                  placeholder="Add a memory (e.g. I prefer TypeScript and Python)"
                  className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-xs focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!newFact.trim()}
                  onClick={() => {
                    onAddMemory(newFact);
                    setNewFact("");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              <div className="max-h-56 space-y-1.5 overflow-y-auto">
                {memories.length === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                    No saved memories yet.
                  </div>
                ) : (
                  memories.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs"
                    >
                      <span>{m.fact}</span>
                      <button
                        type="button"
                        onClick={() => onDeleteMemory(m.id)}
                        aria-label="Delete memory"
                        className="text-[var(--text-muted)] hover:text-red-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => onUpdateSettings(DEFAULT_SETTINGS)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset defaults
            </button>

            <Dialog.Close asChild>
              <button
                type="button"
                className="rounded-xl bg-[var(--text-primary)] px-4 py-2 text-xs font-semibold text-[var(--bg-main)] transition hover:opacity-90"
              >
                Done
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
