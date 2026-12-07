"use client";

import React, { useMemo, useState } from "react";
import {
  Download,
  MessageSquare,
  PanelLeftClose,
  Pencil,
  Search,
  Settings,
  SquarePen,
  Trash2,
  X,
} from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChatSession } from "@/types/chat";
import {
  downloadTextFile,
  exportChatAsJson,
  exportChatAsMarkdown,
  groupChatsByDate,
} from "@/lib/chat-utils";

interface SidebarProps {
  chats: ChatSession[];
  activeChatId: string | null;
  streamingChatIds: string[];
  isDesktopOpen: boolean;
  isMobileOpen: boolean;
  onToggleDesktop: () => void;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectChat: (id: string) => void;
  onRenameChat: (id: string, title: string) => void;
  onDeleteChat: (id: string) => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  chats,
  activeChatId,
  streamingChatIds,
  isDesktopOpen,
  isMobileOpen,
  onToggleDesktop,
  onCloseMobile,
  onNewChat,
  onSelectChat,
  onRenameChat,
  onDeleteChat,
  onOpenSettings,
}: SidebarProps) {
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const filteredChats = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [chats, search]);

  const groups = useMemo(() => groupChatsByDate(filteredChats), [filteredChats]);

  const startRename = (chat: ChatSession) => {
    setEditingId(chat.id);
    setEditingTitle(chat.title);
  };

  const commitRename = () => {
    if (editingId && editingTitle.trim()) {
      onRenameChat(editingId, editingTitle);
    }
    setEditingId(null);
    setEditingTitle("");
  };

  const renderSidebarBody = (isMobile: boolean) => (
    <div className="flex h-full w-[260px] flex-col bg-[var(--bg-sidebar)] text-[var(--text-primary)] select-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={() => (isMobile ? onCloseMobile() : onToggleDesktop())}
          aria-label="Close sidebar"
          title="Close sidebar"
          className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
        >
          {isMobile ? (
            <X className="h-5 w-5" />
          ) : (
            <PanelLeftClose className="h-5 w-5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            onNewChat();
            if (isMobile) onCloseMobile();
          }}
          aria-label="New chat"
          title="New chat"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-sidebar-hover)] hover:text-[var(--text-primary)]"
        >
          <SquarePen className="h-4 w-4" />
          <span>New chat</span>
        </button>
      </div>

      {/* Search */}
      <div className="px-3 pb-2">
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-main)] px-2.5 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search chats"
            aria-label="Search chats"
            className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto px-2 py-1">
        {groups.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-[var(--text-muted)]">
            {search ? "No matching chats" : "No conversations yet"}
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.label} className="mb-4">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold tracking-wide text-[var(--text-muted)]">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.chats.map((chat) => {
                  const isActive = chat.id === activeChatId;
                  const isStreaming = streamingChatIds.includes(chat.id);
                  const isEditing = editingId === chat.id;

                  return (
                    <div
                      key={chat.id}
                      className={`group relative flex items-center rounded-xl transition ${
                        isActive
                          ? "bg-[var(--bg-sidebar-active)]"
                          : "hover:bg-[var(--bg-sidebar-hover)]"
                      }`}
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onBlur={commitRename}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") commitRename();
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          className="w-full rounded-xl bg-[var(--bg-main)] px-2.5 py-2 text-sm text-[var(--text-primary)] ring-1 ring-[var(--accent-nvidia)] focus:outline-none"
                        />
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectChat(chat.id);
                              if (isMobile) onCloseMobile();
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left text-[13.5px]"
                          >
                            {isStreaming ? (
                              <span
                                title="Generating response"
                                className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#76b900]"
                              />
                            ) : (
                              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                            )}
                            <span className="truncate">{chat.title}</span>
                          </button>

                          <div
                            className={`flex items-center pr-1.5 ${
                              isActive
                                ? "opacity-100"
                                : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                            } transition-opacity`}
                          >
                            <button
                              type="button"
                              onClick={() => startRename(chat)}
                              title="Rename"
                              aria-label={`Rename ${chat.title}`}
                              className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-main)] hover:text-[var(--text-primary)]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            <DropdownMenu.Root>
                              <DropdownMenu.Trigger asChild>
                                <button
                                  type="button"
                                  title="Export chat"
                                  aria-label={`Export ${chat.title}`}
                                  className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-main)] hover:text-[var(--text-primary)]"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                </button>
                              </DropdownMenu.Trigger>
                              <DropdownMenu.Portal>
                                <DropdownMenu.Content
                                  align="end"
                                  className="z-50 min-w-[150px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 shadow-lg"
                                >
                                  <DropdownMenu.Item
                                    onSelect={() =>
                                      downloadTextFile(
                                        `${chat.title.replace(/[^a-z0-9-_]+/gi, "_")}.md`,
                                        exportChatAsMarkdown(chat),
                                        "text/markdown;charset=utf-8"
                                      )
                                    }
                                    className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                                  >
                                    Export Markdown (.md)
                                  </DropdownMenu.Item>
                                  <DropdownMenu.Item
                                    onSelect={() =>
                                      downloadTextFile(
                                        `${chat.title.replace(/[^a-z0-9-_]+/gi, "_")}.json`,
                                        exportChatAsJson(chat),
                                        "application/json;charset=utf-8"
                                      )
                                    }
                                    className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none hover:bg-[var(--bg-sidebar-hover)]"
                                  >
                                    Export JSON (.json)
                                  </DropdownMenu.Item>
                                </DropdownMenu.Content>
                              </DropdownMenu.Portal>
                            </DropdownMenu.Root>

                            <button
                              type="button"
                              onClick={() => onDeleteChat(chat.id)}
                              title="Delete"
                              aria-label={`Delete ${chat.title}`}
                              className="rounded-md p-1 text-[var(--text-muted)] hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-[var(--border-subtle)] p-2">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            if (isMobile) onCloseMobile();
          }}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-[var(--text-primary)] transition hover:bg-[var(--bg-sidebar-hover)]"
        >
          <Settings className="h-4 w-4 text-[var(--text-secondary)]" />
          <span>Settings</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        aria-label="Chat history"
        className={`hidden md:block shrink-0 overflow-hidden border-r border-[var(--border-subtle)] transition-[width] duration-200 ease-out ${
          isDesktopOpen ? "w-[260px]" : "w-0 border-r-0"
        }`}
      >
        {isDesktopOpen && renderSidebarBody(false)}
      </aside>

      {/* Mobile drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile chat history"
            className="relative z-10 h-full shadow-2xl"
          >
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
