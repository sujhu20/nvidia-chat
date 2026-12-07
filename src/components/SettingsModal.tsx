"use client";

import React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Slider from "@radix-ui/react-slider";
import { Monitor, Moon, RotateCcw, Sun, X } from "lucide-react";
import {
  ChatSettings,
  DEFAULT_SETTINGS,
  ModelInfo,
  ThemeMode,
} from "@/types/chat";

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: ChatSettings;
  models: ModelInfo[];
  onUpdateSettings: (partial: Partial<ChatSettings>) => void;
}

export function SettingsModal({
  open,
  onOpenChange,
  settings,
  models,
  onUpdateSettings,
}: SettingsModalProps) {
  const themes: Array<{ value: ThemeMode; label: string; icon: React.ReactNode }> = [
    { value: "light", label: "Light", icon: <Sun className="h-3.5 w-3.5" /> },
    { value: "dark", label: "Dark", icon: <Moon className="h-3.5 w-3.5" /> },
    { value: "system", label: "System", icon: <Monitor className="h-3.5 w-3.5" /> },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 shadow-2xl focus:outline-none">
          <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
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

          <div className="mt-5 space-y-5">
            {/* Theme */}
            <div>
              <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                Theme
              </label>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[var(--bg-main)] p-1 border border-[var(--border-subtle)]">
                {themes.map((t) => {
                  const active = settings.theme === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => onUpdateSettings({ theme: t.value })}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
                        active
                          ? "bg-[var(--bg-sidebar-active)] text-[var(--text-primary)] shadow-xs"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {t.icon}
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Default Model */}
            <div>
              <label
                htmlFor="settings-model"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                Model
              </label>
              <select
                id="settings-model"
                value={settings.model}
                onChange={(e) => onUpdateSettings({ model: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[#76b900]"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.id})
                  </option>
                ))}
              </select>
            </div>

            {/* Temperature */}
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
                  <Slider.Range className="absolute h-full rounded-full bg-[#76b900]" />
                </Slider.Track>
                <Slider.Thumb className="block h-4 w-4 rounded-full border border-[var(--border-strong)] bg-white shadow focus:outline-none focus:ring-2 focus:ring-[#76b900]" />
              </Slider.Root>
            </div>

            {/* Top P */}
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
                  <Slider.Range className="absolute h-full rounded-full bg-[#76b900]" />
                </Slider.Track>
                <Slider.Thumb className="block h-4 w-4 rounded-full border border-[var(--border-strong)] bg-white shadow focus:outline-none focus:ring-2 focus:ring-[#76b900]" />
              </Slider.Root>
            </div>

            {/* Max Tokens */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <label
                  htmlFor="settings-max-tokens"
                  className="font-medium text-[var(--text-secondary)]"
                >
                  Max Tokens
                </label>
                <span className="font-mono text-[var(--text-primary)]">
                  {settings.maxTokens}
                </span>
              </div>
              <Slider.Root
                id="settings-max-tokens"
                value={[settings.maxTokens]}
                min={256}
                max={16384}
                step={256}
                onValueChange={([v]) => onUpdateSettings({ maxTokens: v })}
                aria-label="Max Tokens"
                className="relative flex h-5 w-full touch-none items-center select-none"
              >
                <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--border-strong)]">
                  <Slider.Range className="absolute h-full rounded-full bg-[#76b900]" />
                </Slider.Track>
                <Slider.Thumb className="block h-4 w-4 rounded-full border border-[var(--border-strong)] bg-white shadow focus:outline-none focus:ring-2 focus:ring-[#76b900]" />
              </Slider.Root>
            </div>

            {/* System Prompt */}
            <div>
              <label
                htmlFor="settings-system-prompt"
                className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]"
              >
                System Prompt
              </label>
              <textarea
                id="settings-system-prompt"
                rows={4}
                value={settings.systemPrompt}
                onChange={(e) =>
                  onUpdateSettings({ systemPrompt: e.target.value })
                }
                placeholder="Instructions for the assistant..."
                className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[#76b900]"
              />
            </div>
          </div>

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
