export type UserPublic = {
  id: number;
  username: string;
  display_name: string;
  avatar_url: string | null;
  avatar_color: string;
  is_online: boolean;
  last_seen_at: string | null;
};

export type Me = UserPublic & {
  phone: string | null;
  is_verified: boolean;
};

export type Contact = {
  id: number;
  created_at: string;
  user: UserPublic;
};

export type Member = {
  user: UserPublic;
  role: "admin" | "member" | string;
  joined_at: string;
  is_active: boolean;
};

export type LastMessage = {
  id: number;
  content: string;
  sender_id: number;
  created_at: string;
};

export type Conversation = {
  id: number;
  type: "direct" | "group" | string;
  name: string | null;
  avatar_url: string | null;
  avatar_color: string;
  updated_at: string;
  unread_count: number;
  last_message: LastMessage | null;
  other_user: UserPublic | null;
  members: Member[];
  created_by?: number | null;
};

export type ChatMessage = {
  id: number;
  client_message_id: string;
  conversation_id: number;
  sender_id: number;
  sender_display_name: string;
  content: string;
  created_at: string;
  deleted: boolean;
  status: "sending" | "sent" | "delivered" | "read" | "received" | string;
  receipts: { user_id: number; status: string; updated_at: string | null }[];
};

export type Toast = {
  id: string;
  title: string;
  body?: string;
};
