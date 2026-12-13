"use client";

import { useCallback, useEffect, useRef } from "react";
import { api, WS_URL } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useApp } from "@/store/useApp";
import type { ChatMessage, Conversation } from "@/types";

export function useChatSocket() {
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectRef = useRef<number>(800);
  const pendingMessagesRef = useRef<Map<string, object>>(new Map());
  const typingTimeoutsRef = useRef<Map<number, number>>(new Map());

  useEffect(() => {
    let closed = false;

    const connect = () => {
      const token = getToken();
      if (!token || closed) return;
      const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
      socketRef.current = ws;

      ws.onopen = () => {
        reconnectRef.current = 800;
        useApp.getState().setConnected(true);
        pendingMessagesRef.current.forEach((payload) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          try {
            ws.send(JSON.stringify(payload));
          } catch {
            ws.close();
          }
        });
      };

      ws.onclose = (event) => {
        if (socketRef.current === ws) socketRef.current = null;
        useApp.getState().setConnected(false);
        typingTimeoutsRef.current.forEach((timeout, conversationId) => {
          window.clearTimeout(timeout);
          useApp.getState().setTyping(conversationId, null);
        });
        typingTimeoutsRef.current.clear();
        if (closed) return;
        if (event.code === 4401) {
          const state = useApp.getState();
          pendingMessagesRef.current.forEach((_payload, clientMessageId) => {
            state.removeMessageByClientId(clientMessageId);
          });
          if (pendingMessagesRef.current.size > 0) {
            state.pushToast({ title: "Messages not sent", body: "Your session expired. Sign in again to continue." });
          }
          pendingMessagesRef.current.clear();
          return;
        }
        const wait = reconnectRef.current;
        reconnectRef.current = Math.min(wait * 1.6, 8000);
        window.setTimeout(() => {
          void api.conversations().then((items) => {
            useApp.getState().setConversations(items as Conversation[]);
          }).catch(() => undefined);
          const active = useApp.getState().activeId;
          if (active) {
            void api.messages(active).then((items) => {
              useApp.getState().setMessages(active, items as ChatMessage[]);
            }).catch(() => undefined);
          }
          connect();
        }, wait);
      };

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        const state = useApp.getState();
        if (data.event === "message.new" || data.event === "message.ack") {
          const message = data.message as ChatMessage;
          if (data.event === "message.ack") {
            pendingMessagesRef.current.delete(message.client_message_id);
          }
          state.upsertMessage(message);
          if (data.event === "message.new") {
            send({ event: "message.delivered", message_id: message.id });
            if (state.activeId === message.conversation_id) {
              send({
                event: "message.read",
                conversation_id: message.conversation_id,
                message_ids: [message.id],
              });
            } else {
              const conv = state.conversations.find((c) => c.id === message.conversation_id);
              const title = conv?.type === "group" ? conv.name : conv?.other_user?.display_name;
              state.pushToast({ title: title || "New message", body: message.content });
            }
          }
          void api.conversations().then((items) => state.setConversations(items as Conversation[]));
        }
        if (data.event === "receipt.updated") {
          state.upsertMessage(data.message as ChatMessage);
        }
        if (data.event === "error" && data.client_message_id) {
          pendingMessagesRef.current.delete(data.client_message_id);
          state.removeMessageByClientId(data.client_message_id);
          state.pushToast({ title: "Message not sent", body: data.detail || "The server rejected this message." });
        }
        if (data.event === "typing.start") {
          const currentTimeout = typingTimeoutsRef.current.get(data.conversation_id);
          if (currentTimeout !== undefined) window.clearTimeout(currentTimeout);
          state.setTyping(data.conversation_id, {
            user_id: data.user_id,
            display_name: data.display_name,
          });
          const timeout = window.setTimeout(() => {
            useApp.getState().setTyping(data.conversation_id, null);
            typingTimeoutsRef.current.delete(data.conversation_id);
          }, 5000);
          typingTimeoutsRef.current.set(data.conversation_id, timeout);
        }
        if (data.event === "typing.stop") {
          const timeout = typingTimeoutsRef.current.get(data.conversation_id);
          if (timeout !== undefined) window.clearTimeout(timeout);
          typingTimeoutsRef.current.delete(data.conversation_id);
          state.setTyping(data.conversation_id, null);
        }
        if (data.event === "presence.update") {
          state.setConversations(
            state.conversations.map((c) => {
              const otherUser = c.other_user;
              if (otherUser && otherUser.id === data.user_id) {
                return {
                  ...c,
                  other_user: {
                    ...otherUser,
                    is_online: data.is_online,
                    last_seen_at: data.last_seen_at,
                  },
                };
              }
              return {
                ...c,
                members: c.members.map((m) =>
                  m.user.id === data.user_id
                    ? {
                        ...m,
                        user: { ...m.user, is_online: data.is_online, last_seen_at: data.last_seen_at },
                      }
                    : m
                ),
              };
            })
          );
        }
        if (data.event === "group.updated") {
          state.upsertConversation(data.conversation as Conversation);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      socketRef.current?.close();
      typingTimeoutsRef.current.forEach((timeout, conversationId) => {
        window.clearTimeout(timeout);
        useApp.getState().setTyping(conversationId, null);
      });
      typingTimeoutsRef.current.clear();
    };
  }, []);

  const send = useCallback((payload: object) => {
    const ws = socketRef.current;
    const eventPayload = payload as { event?: string; client_message_id?: string };
    if (eventPayload.event === "message.send" && eventPayload.client_message_id) {
      pendingMessagesRef.current.set(eventPayload.client_message_id, payload);
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify(payload));
        } catch {
          ws.close();
        }
      }
      return true;
    }
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(payload));
      return true;
    } catch {
      ws.close();
      return false;
    }
  }, []);

  return { send, socketRef };
}
