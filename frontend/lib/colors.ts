export const AVATAR_COLORS: Record<string, string> = {
  ultramarine: "#2c6bed",
  teal: "#077d92",
  forest: "#3b7845",
  plum: "#aa377a",
  vermilion: "#c73f0a",
  indigo: "#6058ca",
  crimson: "#cf163e",
  wintergreen: "#1d8663",
  violet: "#9932c8",
  steel: "#71717f",
};

export function avatarHex(color?: string | null) {
  return AVATAR_COLORS[color || "ultramarine"] || AVATAR_COLORS.ultramarine;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
