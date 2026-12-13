import { initials } from "@/lib/colors";
import { FileText, Users } from "lucide-react";

const avatarSurfaces: Record<string, { background: string; foreground: string }> = {
  ultramarine: { background: "#e9e9f4", foreground: "#5f69a9" },
  teal: { background: "#e1f1f1", foreground: "#287b87" },
  forest: { background: "#e7f0df", foreground: "#527747" },
  plum: { background: "#f2e4ec", foreground: "#9a4b77" },
  vermilion: { background: "#f5e8dc", foreground: "#a85c3c" },
  indigo: { background: "#e9e8f7", foreground: "#5e60a8" },
  crimson: { background: "#f4e4e9", foreground: "#ad435b" },
  wintergreen: { background: "#e2f0e9", foreground: "#337e67" },
  violet: { background: "#efe5f5", foreground: "#804d96" },
  steel: { background: "#e7e9ec", foreground: "#5f6c79" },
};

export function Avatar({
  name,
  color,
  src,
  size = 36,
  online,
  isGroup,
  isNoteToSelf,
}: {
  name: string;
  color?: string | null;
  src?: string | null;
  size?: number;
  online?: boolean;
  isGroup?: boolean;
  isNoteToSelf?: boolean;
}) {
  const surface = avatarSurfaces[color || "ultramarine"] || avatarSurfaces.ultramarine;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="h-full w-full rounded-full object-cover" />
      ) : isGroup ? (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-[#f2efd9] text-[#5577ba]" aria-hidden>
          <Users style={{ width: size * 0.52, height: size * 0.52 }} strokeWidth={1.8} />
        </div>
      ) : isNoteToSelf ? (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-[#e7f8f8] text-[#2b91a1]" aria-hidden>
          <FileText style={{ width: size * 0.48, height: size * 0.48 }} strokeWidth={1.8} />
        </div>
      ) : (
        <div
          className="flex h-full w-full items-center justify-center rounded-full"
          style={{ background: surface.background, color: surface.foreground, fontSize: size * 0.34, fontWeight: 600 }}
        >
          {initials(name)}
        </div>
      )}
      {online ? (
        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-list)] bg-[#4caf50]" />
      ) : null}
    </div>
  );
}
