"use client";

import { Ellipsis, Filter, Pencil, Search, Users } from "lucide-react";
import { Avatar } from "./Avatar";
import { formatListTime, previewText } from "@/lib/format";
import { useApp } from "@/store/useApp";
import { useState } from "react";

export function ConversationList({
  onNewChat,
  onNewGroup,
}: {
  onNewChat: () => void;
  onNewGroup: () => void;
}) {
  const { me, conversations, activeId, setActiveId, search, setSearch } = useApp();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [promoVisible, setPromoVisible] = useState(true);
  const [moreOpen, setMoreOpen] = useState(false);
  const filtered = conversations.filter((c) => {
    const name = c.type === "group"
      ? c.name || "Group"
      : c.other_user?.id === me?.id
        ? "Note to Self"
        : c.other_user?.display_name || "";
    const hay = `${name} ${c.last_message?.content || ""}`.toLowerCase();
    return (!unreadOnly || c.unread_count > 0) && hay.includes(search.trim().toLowerCase());
  });

  return (
    <section className="relative flex h-full w-full flex-col border-r border-[var(--border)] bg-[var(--bg-list)] md:w-[320px]">
      <header className="flex h-14 items-center justify-between px-4">
        <h1 className="text-[20px] font-semibold tracking-tight">Chats</h1>
        <div className="flex items-center gap-1">
          <button className="icon-btn" title="New message" onClick={onNewChat}>
            <Pencil className="h-[18px] w-[18px]" />
          </button>
          <button
            className="icon-btn"
            title="More options"
            aria-label="More options"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((value) => !value)}
          >
            <Ellipsis className="h-[18px] w-[18px]" />
          </button>
        </div>
      </header>
      {moreOpen ? (
        <div className="absolute right-3 top-12 z-20 w-40 rounded-lg border border-[var(--border)] bg-[var(--bg-modal)] p-1 shadow-xl">
          <button className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm hover:bg-[var(--hover)]" onClick={() => { setMoreOpen(false); onNewGroup(); }}>
            <Users className="h-4 w-4" />New group
          </button>
        </div>
      ) : null}
      <div className="flex items-center gap-1 px-3 pb-2">
        <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-[var(--bg-input)] px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="w-full bg-transparent text-sm outline-none"
          />
        </label>
        <button
          type="button"
          className={`icon-btn shrink-0 ${unreadOnly ? "bg-[var(--selected)] text-[var(--text)]" : ""}`}
          title={unreadOnly ? "Show all conversations" : "Show unread conversations only"}
          aria-label={unreadOnly ? "Show all conversations" : "Show unread conversations only"}
          aria-pressed={unreadOnly}
          onClick={() => setUnreadOnly((value) => !value)}
        >
          <Filter className="h-[18px] w-[18px]" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          conversations.length === 0 && !search.trim() && !unreadOnly ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <h2 className="text-base font-semibold">No chats</h2>
              <p className="mt-2 text-sm text-[var(--text-muted)]">Recent chats will appear here.</p>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center px-6 text-center">
              <p className="text-sm text-[var(--text-muted)]">
                {unreadOnly && !search.trim() ? "No unread conversations." : "No matching conversations."}
              </p>
            </div>
          )
        ) : (
          filtered.map((c) => {
            const title = c.type === "group"
              ? c.name || "Group"
              : c.other_user?.id === me?.id
                ? "Note to Self"
                : c.other_user?.display_name || "Unknown";
            const color = c.type === "group" ? c.avatar_color : c.other_user?.avatar_color;
            const src = c.type === "group" ? c.avatar_url : c.other_user?.avatar_url;
            const online = c.type === "direct" && c.other_user?.id !== me?.id && !!c.other_user?.is_online;
            const mine = c.last_message?.sender_id === me?.id;
            const selected = activeId === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setActiveId(c.id)}
                className={`mx-1 flex w-[calc(100%-8px)] items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-[var(--hover)] ${
                  selected ? "bg-[var(--selected)]" : ""
                }`}
              >
                <Avatar
                  name={title}
                  color={color}
                  src={src}
                  online={online}
                  size={48}
                  isGroup={c.type === "group"}
                  isNoteToSelf={c.type === "direct" && c.other_user?.id === me?.id}
                />
                <div className="min-w-0 flex-1 border-b border-[var(--border)] pb-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className={`truncate text-[15px] ${c.unread_count ? "font-semibold" : "font-medium"}`}>
                      {title}
                    </span>
                    <span className={`text-[12px] ${c.unread_count ? "font-semibold text-[#3a76f0]" : "text-[var(--text-muted)]"}`}>
                      {formatListTime(c.last_message?.created_at || c.updated_at)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p className={`truncate text-[13px] ${c.unread_count ? "text-[var(--text)]" : "text-[var(--text-muted)]"}`}>
                      {previewText(c.last_message?.content, !!mine)}
                    </p>
                    {c.unread_count ? (
                      <span className="min-w-[20px] rounded-full bg-[#3a76f0] px-1.5 text-center text-[11px] font-semibold text-white">
                        {c.unread_count}
                      </span>
                    ) : null}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
      {promoVisible ? (
        <aside className="mx-2 mb-3 rounded-xl border border-white/40 bg-[#4a4a4a] p-3 text-xs shadow-sm">
          <div className="flex gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-white/70 text-xl font-semibold text-white">
              @
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-white">New ways to connect</p>
              <p className="mt-0.5 text-white/90">Introducing phone number privacy, optional usernames and links.</p>
              <div className="mt-3 flex justify-end gap-5 font-medium text-[#d2dffb]">
                <button type="button" onClick={() => setPromoVisible(false)}>Dismiss</button>
                <span>Learn more</span>
              </div>
            </div>
          </div>
        </aside>
      ) : null}
    </section>
  );
}
