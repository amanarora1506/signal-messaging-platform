import { create } from "zustand";
import type { ChatMessage, Contact, Conversation, Me, Toast } from "@/types";

type NavTab = "chats" | "calls" | "stories" | "settings";

type AppState = {
  me: Me | null;
  conversations: Conversation[];
  contacts: Contact[];
  messages: Record<number, ChatMessage[]>;
  activeId: number | null;
  search: string;
  nav: NavTab;
  theme: "system" | "dark" | "light";
  typing: Record<number, { user_id: number; display_name: string } | null>;
  toasts: Toast[];
  connected: boolean;
  setMe: (me: Me | null) => void;
  setConversations: (items: Conversation[]) => void;
  upsertConversation: (item: Conversation) => void;
  setContacts: (items: Contact[]) => void;
  setMessages: (conversationId: number, items: ChatMessage[]) => void;
  upsertMessage: (message: ChatMessage) => void;
  removeMessageByClientId: (clientMessageId: string) => void;
  setActiveId: (id: number | null) => void;
  setSearch: (value: string) => void;
  setNav: (nav: NavTab) => void;
  setTheme: (theme: "system" | "dark" | "light") => void;
  setTyping: (conversationId: number, value: { user_id: number; display_name: string } | null) => void;
  setConnected: (value: boolean) => void;
  pushToast: (toast: Omit<Toast, "id">) => void;
  dismissToast: (id: string) => void;
};

export const useApp = create<AppState>((set, get) => ({
  me: null,
  conversations: [],
  contacts: [],
  messages: {},
  activeId: null,
  search: "",
  nav: "chats",
  theme: "dark",
  typing: {},
  toasts: [],
  connected: false,
  setMe: (me) => set({ me }),
  setConversations: (items) => set({ conversations: items }),
  upsertConversation: (item) =>
    set({
      conversations: [item, ...get().conversations.filter((c) => c.id !== item.id)].sort((a, b) =>
        (b.updated_at || "").localeCompare(a.updated_at || "")
      ),
    }),
  setContacts: (items) => set({ contacts: items }),
  setMessages: (conversationId, items) =>
    set({ messages: { ...get().messages, [conversationId]: items } }),
  upsertMessage: (message) => {
    const current = get().messages[message.conversation_id] || [];
    const without = current.filter(
      (m) => m.id !== message.id && m.client_message_id !== message.client_message_id
    );
    set({
      messages: {
        ...get().messages,
        [message.conversation_id]: [...without, message].sort((a, b) => a.id - b.id),
      },
    });
  },
  removeMessageByClientId: (clientMessageId) => {
    const messages = { ...get().messages };
    for (const [conversationId, items] of Object.entries(messages)) {
      messages[Number(conversationId)] = items.filter((message) => message.client_message_id !== clientMessageId);
    }
    set({ messages });
  },
  setActiveId: (id) => set({ activeId: id }),
  setSearch: (value) => set({ search: value }),
  setNav: (nav) => set({ nav }),
  setTheme: (theme) => set({ theme }),
  setTyping: (conversationId, value) =>
    set({ typing: { ...get().typing, [conversationId]: value } }),
  setConnected: (value) => set({ connected: value }),
  pushToast: (toast) => {
    const id = crypto.randomUUID();
    set({ toasts: [...get().toasts, { ...toast, id }] });
    setTimeout(() => get().dismissToast(id), 4200);
  },
  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
