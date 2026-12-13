"use client";

import { Ellipsis, Phone, Search, Video } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Fragment } from "react";
import { Avatar } from "./Avatar";
import { Composer } from "./Composer";
import { MessageBubble } from "./MessageBubble";
import { SignalLogo } from "./SignalLogo";
import { formatLastSeen, formatMessageDay } from "@/lib/format";
import { useApp } from "@/store/useApp";
import type { Conversation } from "@/types";

export function ChatPane({
  conversation,
  onInfo,
  onComingSoon,
  onSend,
  onTyping,
}: {
  conversation: Conversation | null;
  onInfo: () => void;
  onComingSoon: (label: string) => void;
  onSend: (text: string) => void;
  onTyping: (active: boolean) => void;
}) {
  const { me, messages, typing } = useApp();
  const scroller = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const list = conversation ? messages[conversation.id] || [] : [];
  const typingState = conversation ? typing[conversation.id] : null;
  const isNoteToSelf = conversation?.type === "direct" && conversation.other_user?.id === me?.id;

  const title = conversation
    ? conversation.type === "group"
      ? conversation.name || "Group"
      : conversation.other_user?.id === me?.id
        ? "Note to Self"
        : conversation.other_user?.display_name || "Unknown"
    : "";
  const subtitle = useMemo(() => {
    if (!conversation) return "";
    if (conversation.type === "group") {
      return conversation.members.map((m) => m.user.display_name.split(" ")[0]).join(", ");
    }
    if (conversation.other_user?.id === me?.id) return "Official chat";
    return formatLastSeen(conversation.other_user?.last_seen_at, !!conversation.other_user?.is_online);
  }, [conversation, me?.id]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [list.length, typingState]);

  useEffect(() => {
    setMenuOpen(false);
  }, [conversation?.id]);

  if (!conversation) {
    return (
      <section className="relative hidden h-full flex-1 flex-col items-center justify-center bg-[var(--bg-chat)] md:flex">
        <div className="flex -translate-y-4 flex-col items-center text-center">
          <SignalLogo size={96} />
          <h2 className="mt-5 text-[22px] font-semibold">Welcome to Signal</h2>
          <p className="mt-4 text-base text-[var(--text-muted)]">
            See <a className="text-[#6191f3]" href="https://signal.org/blog/">what&apos;s new</a> in this update
          </p>
        </div>
        <p className="absolute bottom-6 text-sm text-[var(--text-muted)]">Signal is a 501c3 nonprofit</p>
      </section>
    );
  }

  const color =
    conversation.type === "group" ? conversation.avatar_color : conversation.other_user?.avatar_color;
  const src = conversation.type === "group" ? conversation.avatar_url : conversation.other_user?.avatar_url;

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-[var(--bg-chat)]">
      <header className="flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--bg-header)] px-3">
        <button className="flex min-w-0 items-center gap-3" onClick={onInfo}>
          <Avatar
            name={title}
            color={color}
            src={src}
            size={36}
            isGroup={conversation.type === "group"}
            isNoteToSelf={conversation.type === "direct" && conversation.other_user?.id === me?.id}
          />
          <div className="min-w-0 text-left">
            <div className="truncate text-[15px] font-medium">{title}</div>
            <div className="truncate text-[12px] text-[var(--text-muted)]">
              {typingState ? `${typingState.display_name} is typing…` : subtitle}
            </div>
          </div>
        </button>
        <div className="relative flex items-center gap-1">
          <button className="icon-btn" title="Video call" onClick={() => onComingSoon("Video call")}>
            <Video className="h-5 w-5" />
          </button>
          <button className="icon-btn" title="Voice call" onClick={() => onComingSoon("Voice call")}>
            <Phone className="h-5 w-5" />
          </button>
          <button className="icon-btn" title="Search conversation" onClick={() => onComingSoon("Search conversation")}>
            <Search className="h-5 w-5" />
          </button>
          <button
            className="icon-btn"
            title="Conversation menu"
            aria-label="Conversation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <Ellipsis className="h-5 w-5" />
          </button>
          {menuOpen ? (
            <div className="absolute right-0 top-11 z-30 w-52 rounded-lg border border-[var(--border)] bg-[var(--bg-modal)] p-1 shadow-xl">
              <button
                className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-[var(--hover)]"
                onClick={() => {
                  setMenuOpen(false);
                  onInfo();
                }}
              >
                Chat settings
              </button>
            </div>
          ) : null}
        </div>
      </header>
      <div ref={scroller} className="flex-1 space-y-1 overflow-y-auto py-3">
        {isNoteToSelf ? (
          <div className="mx-auto mt-8 flex w-[240px] flex-col items-center rounded-[26px] border border-white/40 px-5 py-4 text-center">
            <Avatar name="Note to Self" size={64} isNoteToSelf />
            <h2 className="mt-2 text-base font-semibold">Note to Self</h2>
            <span className="mt-1 rounded-full bg-[#4d83dd] px-2 py-1 text-[11px] font-medium text-white">Official chat</span>
            <p className="mt-3 text-xs leading-4 text-[var(--text)]">
              You can add notes for yourself in this chat. If your account has any linked devices, new notes will be synced.
            </p>
          </div>
        ) : null}
        {conversation.type === "group" && list.length === 0 ? (
          <div className="flex min-h-full flex-col items-center justify-center px-4 pb-6 text-center">
            <div className="mb-5 flex max-w-[320px] flex-col items-center rounded-[28px] border border-white/35 px-7 py-6">
              <Avatar name={title} color={color} src={src} size={72} isGroup />
              <h2 className="mt-3 text-lg font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-[var(--text-muted)]">
                {conversation.members.length > 1
                  ? `${conversation.members.length - 1} other group member${conversation.members.length === 2 ? "" : "s"}`
                  : "No other group members yet"}
              </p>
            </div>
            <p className="text-xs text-[var(--text-muted)]">Today</p>
            <p className="mt-5 text-sm text-[var(--text-muted)]">
              {conversation.created_by === me?.id ? "You created the group." : "This is the beginning of the group."}
            </p>
          </div>
        ) : null}
        {list.map((message, index) => {
          const prev = list[index - 1];
          const next = list[index + 1];
          const groupedWithPrevious = !!prev && prev.sender_id === message.sender_id;
          const groupedWithNext = !!next && next.sender_id === message.sender_id;
          const showName =
            conversation.type === "group" && (!prev || prev.sender_id !== message.sender_id);
          const day = formatMessageDay(message.created_at);
          const previousDay = prev ? formatMessageDay(prev.created_at) : "";
          return (
            <Fragment key={message.client_message_id || message.id}>
              {day !== previousDay ? <div className="py-3 text-center text-xs text-[var(--text-muted)]">{day}</div> : null}
              <MessageBubble
                message={message}
                mine={message.sender_id === me?.id}
                showName={showName}
                groupedWithPrevious={groupedWithPrevious}
                groupedWithNext={groupedWithNext}
              />
            </Fragment>
          );
        })}
        {typingState ? (
          <div className="px-4 pt-2 text-[13px] text-[var(--text-muted)]">{typingState.display_name} is typing…</div>
        ) : null}
      </div>
      <Composer onSend={onSend} onTyping={onTyping} />
    </section>
  );
}
