"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, AtSign, Bell, ChevronRight, Clock, GalleryVertical, Hash, Link2, ListFilter, MoreHorizontal, Palette, Pencil, Phone, PhoneCall, Plus, Search, Shield, Users, Video } from "lucide-react";
import { api } from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { useChatSocket } from "@/hooks/useChatSocket";
import { useApp } from "@/store/useApp";
import type { ChatMessage, Contact, Conversation, Me, UserPublic } from "@/types";
import { ChatPane } from "./ChatPane";
import { ConversationList } from "./ConversationList";
import { Modal } from "./Modal";
import { NavRail } from "./NavRail";
import { SettingsPanel } from "./SettingsPanel";
import { Toasts } from "./Toasts";
import { Avatar } from "./Avatar";
import { AVATAR_COLORS } from "@/lib/colors";

export function ChatApp() {
  const router = useRouter();
  const { send } = useChatSocket();
  const {
    me,
    setMe,
    conversations,
    setConversations,
    upsertConversation,
    contacts,
    setContacts,
    activeId,
    setActiveId,
    setMessages,
    upsertMessage,
    nav,
    setNav,
    theme,
    setTheme,
    pushToast,
  } = useApp();

  const [ready, setReady] = useState(false);
  const [themeLoaded, setThemeLoaded] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [comingSoon, setComingSoon] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState<"all" | "username" | "phone">("all");
  const [results, setResults] = useState<UserPublic[]>([]);
  const [groupName, setGroupName] = useState("");
  const [groupMembers, setGroupMembers] = useState<number[]>([]);
  const [groupStep, setGroupStep] = useState<"members" | "name">("members");
  const [groupQuery, setGroupQuery] = useState("");
  const [groupAvatarColor, setGroupAvatarColor] = useState("ultramarine");
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const conversation = useMemo(
    () => conversations.find((c) => c.id === activeId) || null,
    [conversations, activeId]
  );

  const loadAll = useCallback(async () => {
    const [meRes, convRes, contactRes] = await Promise.all([
      api.me(),
      api.conversations(),
      api.contacts(),
    ]);
    setMe(meRes as Me);
    setConversations(convRes as Conversation[]);
    setContacts(contactRes as Contact[]);
  }, [setContacts, setConversations, setMe]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    const stored = localStorage.getItem("signal_clone_theme");
    if (stored === "system" || stored === "dark" || stored === "light") setTheme(stored);
    setThemeLoaded(true);
    loadAll()
      .catch(() => {
        clearToken();
        router.replace("/login");
      })
      .finally(() => setReady(true));
  }, [loadAll, router, setTheme]);

  useEffect(() => {
    if (!themeLoaded) return;
    const root = document.documentElement;
    const applyTheme = () => {
      root.dataset.theme = theme === "system"
        ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
        : theme;
    };
    applyTheme();
    localStorage.setItem("signal_clone_theme", theme);
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [theme, themeLoaded]);

  useEffect(() => {
    if (!activeId) return;
    void api.messages(activeId).then((items) => {
      setMessages(activeId, items as ChatMessage[]);
      const unread = (items as ChatMessage[])
        .filter((m) => m.sender_id !== useApp.getState().me?.id)
        .map((m) => m.id);
      send({ event: "message.read", conversation_id: activeId, message_ids: unread });
      void api.conversations().then((list) => setConversations(list as Conversation[]));
    });
    setMobileShowChat(true);
  }, [activeId, send, setConversations, setMessages]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNewChatOpen(false);
        setNewGroupOpen(false);
        setInfoOpen(false);
        setComingSoon(null);
        if (mobileShowChat) {
          setMobileShowChat(false);
          setActiveId(null);
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setNewChatOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileShowChat, setActiveId]);

  const searchUsers = async (value: string) => {
    setQuery(value);
    if (!value.trim()) {
      setResults([]);
      return;
    }
    setResults((await api.searchUsers(value)) as UserPublic[]);
  };

  const startDirect = async (user: UserPublic) => {
    await api.addContact({ user_id: user.id }).catch(() => undefined);
    const conv = (await api.createDirect({ user_id: user.id })) as Conversation;
    upsertConversation(conv);
    setActiveId(conv.id);
    setNewChatOpen(false);
    setNewGroupOpen(false);
    setQuery("");
    setResults([]);
    await loadAll();
  };

  const createGroup = async () => {
    if (!groupName.trim() || groupMembers.length === 0) return;
    try {
      const conv = (await api.createGroup({
        name: groupName.trim(),
        member_ids: groupMembers,
        avatar_color: groupAvatarColor,
      })) as Conversation;
      upsertConversation(conv);
      setActiveId(conv.id);
      setNewGroupOpen(false);
      setGroupName("");
      setGroupMembers([]);
      setGroupStep("members");
      setGroupQuery("");
    } catch {
      pushToast({ title: "Group not created", body: "Please check the group name and selected members, then try again." });
    }
  };

  const openGroupCreation = () => {
    setNewChatOpen(false);
    setGroupName("");
    setGroupMembers([]);
    setGroupStep("members");
    setGroupQuery("");
    setGroupAvatarColor("ultramarine");
    setNewGroupOpen(true);
  };

  const onSend = (text: string) => {
    if (!conversation || !me) return;
    const client_message_id = crypto.randomUUID();
    const optimisticMessage: ChatMessage = {
      id: Date.now() * -1,
      client_message_id,
      conversation_id: conversation.id,
      sender_id: me.id,
      sender_display_name: me.display_name,
      content: text,
      created_at: new Date().toISOString(),
      deleted: false,
      status: "sending",
      receipts: [],
    };
    upsertMessage(optimisticMessage);
    const queued = send({
      event: "message.send",
      conversation_id: conversation.id,
      client_message_id,
      content: text,
    });
    if (!queued) {
      useApp.getState().removeMessageByClientId(client_message_id);
      pushToast({ title: "Message not sent", body: "The connection is unavailable. Please try again." });
    }
  };

  const onTyping = (active: boolean) => {
    if (!conversation) return;
    send({ event: active ? "typing.start" : "typing.stop", conversation_id: conversation.id });
  };

  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center bg-[var(--bg-app)] text-[var(--text-muted)]">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg-app)] text-[var(--text)]">
      <NavRail onProfile={() => setNav("settings")} />
      {nav === "chats" ? (
        <>
          <div className={`${mobileShowChat ? "hidden md:flex" : "flex"} h-full`}>
            {newChatOpen ? (
              <section className="flex h-full w-full flex-col border-r border-[var(--border)] bg-[var(--bg-list)] md:w-[320px]">
                <header className="flex h-14 items-center gap-3 px-3">
                  <button className="icon-btn" aria-label="Back to chats" onClick={() => setNewChatOpen(false)}><ArrowLeft className="h-5 w-5" /></button>
                  <h1 className="flex-1 text-center text-lg font-semibold">New chat</h1>
                  <span className="w-9" />
                </header>
                <label className="mx-3 flex items-center gap-2 rounded-lg bg-[var(--bg-input)] px-3 py-2">
                  <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  <input
                    id="new-chat-search"
                    className="w-full bg-transparent text-sm outline-none"
                    placeholder={searchMode === "phone" ? "Find by phone number" : searchMode === "username" ? "Find by username" : "Name, username, or number"}
                    value={query}
                    onChange={(event) => void searchUsers(event.target.value)}
                  />
                </label>
                <div className="py-2">
                  <button className="flex h-11 w-full items-center gap-3 px-5 text-left hover:bg-[var(--hover)]" onClick={openGroupCreation}>
                    <Users className="h-5 w-5 text-[var(--text-muted)]" /><span className="text-sm font-medium">New group</span>
                  </button>
                  <button className="flex h-11 w-full items-center gap-3 px-5 text-left hover:bg-[var(--hover)]" onClick={() => { setSearchMode("username"); setQuery(""); document.getElementById("new-chat-search")?.focus(); }}>
                    <AtSign className="h-5 w-5 text-[var(--text-muted)]" /><span className="text-sm font-medium">Find by username</span>
                  </button>
                  <button className="flex h-11 w-full items-center gap-3 px-5 text-left hover:bg-[var(--hover)]" onClick={() => { setSearchMode("phone"); setQuery(""); document.getElementById("new-chat-search")?.focus(); }}>
                    <Hash className="h-5 w-5 text-[var(--text-muted)]" /><span className="text-sm font-medium">Find by phone number</span>
                  </button>
                </div>
                <p className="px-5 pb-1 pt-2 text-sm font-semibold">Contacts</p>
                <div className="flex-1 overflow-y-auto">
                  {me ? (
                    <button className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-[var(--hover)]" onClick={() => void startDirect(me)}>
                      <Avatar name="Note to Self" color="ultramarine" isNoteToSelf />
                      <span className="text-sm font-medium">Note to Self</span>
                    </button>
                  ) : null}
                  {(query.trim() ? results : contacts.map((contact) => contact.user)).map((user) => (
                    <button key={user.id} className="flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-[var(--hover)]" onClick={() => void startDirect(user)}>
                      <Avatar name={user.display_name} color={user.avatar_color} src={user.avatar_url} />
                      <span className="min-w-0"><span className="block truncate text-sm font-medium">{user.display_name}</span><span className="block truncate text-xs text-[var(--text-muted)]">@{user.username}</span></span>
                    </button>
                  ))}
                  {query.trim() && results.length === 0 ? <p className="px-5 py-4 text-sm text-[var(--text-muted)]">No contacts found</p> : null}
                </div>
              </section>
            ) : newGroupOpen ? (
              <section className="relative flex h-full w-full flex-col border-r border-[var(--border)] bg-[var(--bg-list)] md:w-[320px]">
                <header className="flex h-14 items-center gap-2 px-3">
                  <button className="icon-btn" aria-label="Back" onClick={() => groupStep === "name" ? setGroupStep("members") : (setNewGroupOpen(false), setNewChatOpen(true))}><ArrowLeft className="h-5 w-5" /></button>
                  <h1 className="flex-1 text-center text-base font-semibold">{groupStep === "members" ? "Choose members" : "Name this group"}</h1>
                  <span className="w-9" />
                </header>
                {groupStep === "members" ? (
                  <>
                    <label className="mx-3 mb-3 flex items-center gap-2 rounded-lg bg-[var(--bg-input)] px-3 py-2">
                      <Search className="h-4 w-4 text-[var(--text-muted)]" />
                      <input className="w-full bg-transparent text-sm outline-none" placeholder="Name, username, or number" value={groupQuery} onChange={(e) => setGroupQuery(e.target.value)} />
                    </label>
                    <p className="px-4 pb-1 text-sm font-semibold">Contacts</p>
                    <div className="flex-1 overflow-y-auto">
                      {contacts.filter((contact) => `${contact.user.display_name} ${contact.user.username}`.toLowerCase().includes(groupQuery.trim().toLowerCase())).map((contact) => {
                        const selected = groupMembers.includes(contact.user.id);
                        return <button key={contact.id} aria-pressed={selected} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-[var(--hover)]" onClick={() => setGroupMembers((ids) => selected ? ids.filter((id) => id !== contact.user.id) : [...ids, contact.user.id])}>
                          <Avatar name={contact.user.display_name} color={contact.user.avatar_color} src={contact.user.avatar_url} />
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">{contact.user.display_name}</span>
                          <span className={`h-5 w-5 rounded-full border ${selected ? "border-[#3a76f0] bg-[#3a76f0]" : "border-[var(--text-muted)]"}`} />
                        </button>;
                      })}
                    </div>
                    <footer className="flex items-center justify-between border-t border-[var(--border)] p-3">
                      <span className="text-xs text-[var(--text-muted)]">{groupMembers.length} selected</span>
                      <button className="btn-primary" disabled={groupMembers.length === 0} onClick={() => setGroupStep("name")}>Next</button>
                    </footer>
                  </>
                ) : (
                  <>
                    <div className="flex flex-col items-center px-5 pt-5">
                      <Avatar name={groupName || "Group"} color={groupAvatarColor} size={88} isGroup />
                      <div className="mt-3 flex max-w-full flex-wrap justify-center gap-1.5" aria-label="Group avatar color">
                        {Object.entries(AVATAR_COLORS).map(([name, color]) => <button key={name} type="button" aria-label={`${name} group color`} aria-pressed={groupAvatarColor === name} className={`h-5 w-5 rounded-full border-2 ${groupAvatarColor === name ? "border-white" : "border-transparent"}`} style={{ backgroundColor: color }} onClick={() => setGroupAvatarColor(name)} />)}
                      </div>
                    </div>
                    <input className="field mx-4 mt-5 w-auto" placeholder="Group name" value={groupName} maxLength={120} onChange={(e) => setGroupName(e.target.value)} />
                    <p className="px-4 pb-1 pt-5 text-sm font-semibold">Members</p>
                    <div className="flex-1 overflow-y-auto">
                      {contacts.filter((contact) => groupMembers.includes(contact.user.id)).map((contact) => <div key={contact.id} className="flex items-center gap-3 px-4 py-2"><Avatar name={contact.user.display_name} color={contact.user.avatar_color} src={contact.user.avatar_url} size={32} /><span className="text-sm">{contact.user.display_name}</span></div>)}
                    </div>
                    <footer className="flex justify-end border-t border-[var(--border)] p-3">
                      <button className="btn-primary" disabled={!groupName.trim()} onClick={() => void createGroup()}>Create</button>
                    </footer>
                  </>
                )}
              </section>
            ) : (
              <ConversationList onNewChat={() => { setSearchMode("all"); setNewChatOpen(true); }} onNewGroup={openGroupCreation} />
            )}
          </div>
          <div className={`${mobileShowChat ? "flex" : "hidden md:flex"} min-w-0 flex-1`}>
            {infoOpen && conversation ? (
              <ConversationDetails
                conversation={conversation}
                onBack={() => setInfoOpen(false)}
                onComingSoon={setComingSoon}
                onChanged={loadAll}
              />
            ) : (
              <ChatPane
                conversation={conversation}
                onInfo={() => setInfoOpen(true)}
                onComingSoon={setComingSoon}
                onSend={onSend}
                onTyping={onTyping}
              />
            )}
          </div>
        </>
      ) : nav === "settings" ? (
        <SettingsPanel />
      ) : nav === "calls" ? (
        <CallsScreen onComingSoon={setComingSoon} />
      ) : nav === "stories" ? (
        <StoriesScreen me={me} onComingSoon={setComingSoon} />
      ) : (
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-semibold capitalize">{nav}</h2>
            <p className="mt-2 text-[var(--text-muted)]">Coming soon</p>
          </div>
        </div>
      )}

      <Modal title={comingSoon || "Coming soon"} open={!!comingSoon} onClose={() => setComingSoon(null)}>
        <p className="text-[var(--text-muted)]">This feature is a placeholder for the assignment, matching Signal’s UI entry point.</p>
      </Modal>
      <Toasts />
    </div>
  );
}

function CallsScreen({ onComingSoon }: { onComingSoon: (label: string) => void }) {
  const [query, setQuery] = useState("");

  return (
    <div className="flex min-w-0 flex-1">
      <section className="flex h-full w-full shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg-list)] md:w-[320px]" aria-label="Calls">
        <header className="flex h-14 shrink-0 items-center gap-2 px-4">
          <h1 className="flex-1 text-lg font-semibold">Calls</h1>
          <button className="icon-btn" title="Create a Call Link" aria-label="Create a Call Link" onClick={() => onComingSoon("Call links")}>
            <PhoneCall className="h-5 w-5" />
          </button>
          <button className="icon-btn" title="More call options" aria-label="More call options" onClick={() => onComingSoon("Call options")}>
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </header>
        <div className="flex shrink-0 items-center gap-2 px-3 pb-2">
          <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg bg-[var(--bg-input)] px-3">
            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            <input className="w-full bg-transparent text-sm outline-none" placeholder="Search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search calls" />
          </label>
          <button className="icon-btn" title="Filter calls" aria-label="Filter calls" onClick={() => onComingSoon("Call filters")}>
            <ListFilter className="h-4 w-4" />
          </button>
        </div>
        <button className="flex h-12 shrink-0 items-center gap-3 px-5 text-left hover:bg-[var(--hover)]" onClick={() => onComingSoon("Call links")}>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--selected)] text-[var(--text)]">
            <Link2 className="h-5 w-5" />
          </span>
          <span className="text-sm font-medium">Create a Call Link</span>
        </button>
        <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
          <h2 className="text-base font-semibold">No calls</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">Recent calls will appear here.</p>
        </div>
      </section>
      <main className="flex min-w-0 flex-1 items-center justify-center bg-[var(--bg-chat)]">
        <div className="flex flex-col items-center px-6 text-center">
          <Phone className="h-8 w-8 text-[var(--text-muted)]" strokeWidth={1.8} />
          <p className="mt-3 text-sm text-[var(--text-muted)]">Click <PhoneCall className="mx-1 inline h-4 w-4 align-[-3px]" /> to start a new voice or video call.</p>
        </div>
      </main>
    </div>
  );
}

function StoriesScreen({ me, onComingSoon }: { me: Me | null; onComingSoon: (label: string) => void }) {
  const [query, setQuery] = useState("");
  const displayName = me?.display_name || "My Story";

  return (
    <div className="flex min-w-0 flex-1">
      <section className="flex h-full w-full shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg-list)] md:w-[320px]" aria-label="Stories">
        <header className="flex h-14 shrink-0 items-center gap-2 px-4">
          <h1 className="flex-1 text-lg font-semibold">Stories</h1>
          <button className="icon-btn" title="Add story" aria-label="Add story" onClick={() => onComingSoon("Story publishing")}>
            <Plus className="h-5 w-5" />
          </button>
          <button className="icon-btn" title="More story options" aria-label="More story options" onClick={() => onComingSoon("Story options")}>
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </header>
        <div className="flex shrink-0 items-center gap-2 px-3 pb-2">
          <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg bg-[var(--bg-input)] px-3">
            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            <input className="w-full bg-transparent text-sm outline-none" placeholder="Search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search stories" />
          </label>
        </div>
        <button className="flex h-16 shrink-0 items-center gap-3 px-4 text-left hover:bg-[var(--hover)]" onClick={() => onComingSoon("Story publishing")}>
          <span className="relative">
            <Avatar name={displayName} color={me?.avatar_color} src={me?.avatar_url} size={48} />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-[var(--bg-list)] bg-[#3a76f0] text-white">
              <Plus className="h-3 w-3" strokeWidth={2.5} />
            </span>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">My Story</span>
            <span className="block text-sm text-[var(--text-muted)]">Add a story</span>
          </span>
        </button>
        <div className="flex flex-1 flex-col items-center justify-center px-5 text-center">
          <h2 className="text-base font-semibold">No stories</h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">New updates will appear here.</p>
        </div>
      </section>
      <main className="flex min-w-0 flex-1 items-center justify-center bg-[var(--bg-chat)]">
        <div className="flex flex-col items-center px-6 text-center">
          <GalleryVertical className="h-8 w-8 text-[var(--text-muted)]" strokeWidth={1.8} />
          <p className="mt-3 text-sm text-[var(--text-muted)]">Click <Plus className="mx-1 inline h-4 w-4 align-[-3px]" /> to add an update.</p>
        </div>
      </main>
    </div>
  );
}

function ConversationDetails({
  conversation,
  onBack,
  onComingSoon,
  onChanged,
}: {
  conversation: Conversation;
  onBack: () => void;
  onComingSoon: (label: string) => void;
  onChanged: () => Promise<void>;
}) {
  const me = useApp((state) => state.me);
  const isGroup = conversation.type === "group";
  const isSelf = !isGroup && conversation.other_user?.id === me?.id;
  const title = isGroup ? conversation.name || "Group" : isSelf ? "Note to Self" : conversation.other_user?.display_name || "Unknown";
  const avatarColor = isGroup ? conversation.avatar_color : conversation.other_user?.avatar_color;
  const avatarUrl = isGroup ? conversation.avatar_url : conversation.other_user?.avatar_url;

  return (
    <section className="relative h-full min-w-0 flex-1 overflow-y-auto bg-[var(--bg-chat)]">
      <button className="icon-btn absolute left-4 top-4" aria-label="Back to conversation" onClick={onBack}>
        <ArrowLeft className="h-5 w-5" />
      </button>
      <div className="mx-auto max-w-[700px] px-6 pb-12 pt-8">
        <div className="flex flex-col items-center">
          <Avatar name={title} color={avatarColor} src={avatarUrl} size={88} isGroup={isGroup} isNoteToSelf={isSelf} />
          <h1 className="mt-3 text-xl font-semibold">{title}</h1>
          {!isGroup && !isSelf ? <p className="mt-1 text-sm text-[var(--text-muted)]">@{conversation.other_user?.username}</p> : null}
          <div className="mt-5 flex justify-center gap-3">
            {[
              { label: "Video", icon: Video },
              { label: "Audio", icon: Phone },
              { label: "Mute", icon: Bell },
              { label: "Search", icon: Search },
            ].map(({ label, icon: Icon }) => (
              <button key={label} className="flex min-w-[64px] flex-col items-center gap-1 text-xs" onClick={() => onComingSoon(label)}>
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--selected)] hover:bg-[var(--bg-input)]">
                  <Icon className="h-5 w-5" />
                </span>
                {label}
              </button>
            ))}
          </div>
        </div>

        {isGroup ? (
          <div className="mt-7 rounded-2xl bg-[var(--selected)] p-5">
            <GroupMembers conversation={conversation} onChanged={onChanged} />
          </div>
        ) : (
          <>
            <div className="mt-7 overflow-hidden rounded-2xl bg-[var(--selected)]">
              <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5 text-sm">
                <Clock className="h-4 w-4 text-[var(--text-muted)]" />
                <span className="flex-1">Disappearing messages</span>
                <span className="text-[var(--text-muted)]">Off</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
              <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5 text-sm">
                <Pencil className="h-4 w-4 text-[var(--text-muted)]" />
                <span className="flex-1">Nickname</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
              <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5 text-sm">
                <Palette className="h-4 w-4 text-[var(--text-muted)]" />
                <span className="flex-1">Chat color</span>
                <span className="h-5 w-5 rounded-full bg-[#3a8ce8]" />
              </div>
              <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5 text-sm">
                <Bell className="h-4 w-4 text-[var(--text-muted)]" />
                <span className="flex-1">Notifications</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
              <div className="flex items-center gap-3 px-4 py-3.5 text-sm">
                <Shield className="h-4 w-4 text-[var(--text-muted)]" />
                <span className="flex-1">View Safety Number</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
            </div>
            <h2 className="mt-6 px-2 text-sm font-semibold">No groups in common</h2>
            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[var(--selected)] px-4 py-4 text-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-input)]"><Users className="h-5 w-5" /></span>
              Add to a group
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function GroupMembers({
  conversation,
  onChanged,
}: {
  conversation: Conversation;
  onChanged: () => Promise<void>;
}) {
  const me = useApp((s) => s.me);
  const contacts = useApp((s) => s.contacts);
  const isAdmin = conversation.members.some((m) => m.user.id === me?.id && m.role === "admin");
  const memberIds = new Set(conversation.members.map((m) => m.user.id));

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{conversation.members.length} members</h3>
      <div className="space-y-2">
        {conversation.members.map((m) => (
          <div key={m.user.id} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Avatar name={m.user.display_name} color={m.user.avatar_color} src={m.user.avatar_url} size={32} />
              <div>
                <div className="text-sm">{m.user.display_name}</div>
                <div className="text-[11px] uppercase text-[var(--text-muted)]">{m.role}</div>
              </div>
            </div>
            {isAdmin && m.user.id !== me?.id ? (
              <button
                className="text-xs text-[#f44336]"
                onClick={async () => {
                  await api.removeGroupMember(conversation.id, m.user.id);
                  await onChanged();
                }}
              >
                Remove
              </button>
            ) : null}
          </div>
        ))}
      </div>
      {isAdmin ? (
        <div className="mt-4">
          <p className="mb-2 text-sm font-medium">Add member</p>
          {contacts
            .filter((c) => !memberIds.has(c.user.id))
            .map((c) => (
              <button
                key={c.id}
                className="mb-1 flex w-full items-center gap-2 rounded-lg px-2 py-1 hover:bg-[var(--hover)]"
                onClick={async () => {
                  await api.addGroupMember(conversation.id, c.user.id);
                  await onChanged();
                }}
              >
                <Avatar name={c.user.display_name} color={c.user.avatar_color} size={28} />
                <span className="text-sm">{c.user.display_name}</span>
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
}
