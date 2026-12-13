export function formatTime(iso: string | null | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatMessageDay(iso: string | null | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
}

export function formatListTime(iso: string | null | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) return formatTime(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate()
  ) {
    return "Yesterday";
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function formatLastSeen(iso: string | null | undefined, online: boolean) {
  if (online) return "Online";
  if (!iso) return "Last seen recently";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Last seen recently";
  const listTime = formatListTime(iso);
  if (listTime === "Yesterday" || !listTime.includes(":")) return `Last seen ${listTime.toLowerCase()}`;
  return `Last seen at ${formatTime(iso)}`;
}

export function previewText(content: string | undefined, mine: boolean) {
  if (!content) return "No messages yet";
  const trimmed = content.length > 42 ? `${content.slice(0, 42)}…` : content;
  return mine ? `You: ${trimmed}` : trimmed;
}
