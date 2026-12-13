"use client";

import { Bell, ChevronRight, Globe, Info, Laptop, Palette, Shield, Smartphone, User, UserRound } from "lucide-react";
import { AVATAR_COLORS } from "@/lib/colors";
import { api } from "@/lib/api";
import { clearToken } from "@/lib/auth";
import { useApp } from "@/store/useApp";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar } from "./Avatar";

type SettingsSection = "profile" | "privacy" | "notifications" | "appearance" | "linked" | "about";

const settingsItems: { id: SettingsSection; label: string; icon: typeof User }[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "privacy", label: "Privacy", icon: Shield },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "linked", label: "Linked devices", icon: Smartphone },
  { id: "about", label: "About", icon: Info },
];

export function SettingsPanel() {
  const router = useRouter();
  const { me, setMe, theme, setTheme, pushToast } = useApp();
  const [name, setName] = useState(me?.display_name || "");
  const [section, setSection] = useState<SettingsSection>("profile");
  const [avatarEditing, setAvatarEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!me) return null;

  const saveProfile = async () => {
    if (!name.trim()) {
      pushToast({ title: "Name required", body: "Enter a display name before saving." });
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateMe({ display_name: name.trim() });
      setMe(updated as typeof me);
      setName((updated as typeof me).display_name);
      pushToast({ title: "Profile updated" });
    } catch (error) {
      pushToast({ title: "Profile not saved", body: error instanceof Error ? error.message : "Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const saveAvatarColor = async (color: string) => {
    try {
      const updated = await api.updateMe({ avatar_color: color });
      setMe(updated as typeof me);
    } catch (error) {
      pushToast({ title: "Avatar not updated", body: error instanceof Error ? error.message : "Please try again." });
    }
  };

  return (
    <div className="flex h-full min-w-0 flex-1 bg-[var(--bg-chat)]">
      <aside className="w-[280px] shrink-0 overflow-y-auto border-r border-[var(--border)] bg-[var(--bg-list)] p-3">
        <h2 className="px-3 py-3 text-xl font-semibold">Settings</h2>
        <button
          className="mb-3 flex w-full items-center gap-3 rounded-lg bg-[var(--selected)] p-3 text-left"
          onClick={() => setSection("profile")}
        >
          <Avatar name={me.display_name} color={me.avatar_color} src={me.avatar_url} size={44} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{me.display_name}</span>
            <span className="block truncate text-xs text-[var(--text-muted)]">{me.phone || `@${me.username}`}</span>
          </span>
        </button>
        {settingsItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`mb-1 flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm ${section === item.id ? "bg-[var(--selected)] font-semibold" : "hover:bg-[var(--hover)]"}`}
              onClick={() => setSection(item.id)}
            >
              <Icon className="h-[18px] w-[18px] text-[var(--text-muted)]" />
              {item.label}
            </button>
          );
        })}
        <button
          className="mt-5 flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-[#f28b82] hover:bg-[var(--hover)]"
          onClick={() => {
            clearToken();
            setMe(null);
            router.replace("/login");
          }}
        >
          <UserRound className="h-[18px] w-[18px]" />
          Sign out
        </button>
      </aside>

      <main className="flex-1 overflow-y-auto px-6 py-8 md:px-10">
        <div className="mx-auto w-full max-w-[660px]">
          <h1 className="mb-7 text-center text-base font-semibold">{section === "profile" ? "Profile" : settingsItems.find((item) => item.id === section)?.label || "About"}</h1>
          {section === "profile" ? (
            <div>
              <div className="mb-5 flex flex-col items-center">
                <Avatar name={name || me.display_name} color={me.avatar_color} src={me.avatar_url} size={76} />
                <button className="mt-2 rounded-full bg-[var(--selected)] px-3 py-1 text-xs font-medium hover:bg-[var(--hover)]" onClick={() => setAvatarEditing((value) => !value)}>
                  {avatarEditing ? "Done" : "Edit avatar"}
                </button>
              </div>
              {avatarEditing ? (
                <div className="mb-4 flex justify-center gap-2 rounded-xl bg-[var(--selected)] p-3" aria-label="Avatar color choices">
                  {Object.entries(AVATAR_COLORS).map(([color, value]) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`${color} avatar color`}
                      aria-pressed={me.avatar_color === color}
                      className={`h-7 w-7 rounded-full border-2 ${me.avatar_color === color ? "border-white" : "border-transparent"}`}
                      style={{ background: value }}
                      onClick={() => void saveAvatarColor(color)}
                    />
                  ))}
                </div>
              ) : null}
              <div className="overflow-hidden rounded-xl bg-[var(--selected)]">
                <label className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
                  <User className="h-4 w-4 text-[var(--text-muted)]" />
                  <span className="sr-only">Display name</span>
                  <input
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none focus-visible:ring-1 focus-visible:ring-[#79a9ff]"
                    aria-label="Display name"
                    value={name}
                    maxLength={80}
                    onChange={(event) => setName(event.target.value)}
                  />
                </label>
                <div className="flex items-center gap-3 px-4 py-3 text-sm">
                  <span className="text-[var(--text-muted)]">@</span>
                  <span>{me.username}</span>
                </div>
                {me.phone ? (
                  <div className="border-t border-[var(--border)] px-4 py-3 text-sm text-[var(--text-muted)]">{me.phone}</div>
                ) : null}
              </div>
              <p className="mt-2 text-center text-xs text-[var(--text-muted)]">Your profile and changes to it are visible to people you message.</p>
              <div className="mt-4 flex justify-end">
                <button className="btn-primary" disabled={saving || !name.trim()} onClick={() => void saveProfile()}>
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          ) : null}

          {section === "appearance" ? (
            <div className="overflow-hidden rounded-xl bg-[var(--selected)]">
              <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-4 text-sm">
                <span className="flex items-center gap-3"><Globe className="h-4 w-4" />Language</span>
                <span className="flex items-center gap-1 text-[var(--text-muted)]">System language <ChevronRight className="h-4 w-4" /></span>
              </div>
              <div className="flex items-center justify-between px-4 py-4 text-sm">
                <span className="flex items-center gap-3"><Palette className="h-4 w-4" />Theme</span>
                <div className="flex rounded-full bg-[var(--bg-input)] p-1">
                  {(["system", "light", "dark"] as const).map((value) => (
                    <button
                      key={value}
                      className={`rounded-full px-3 py-1 text-xs capitalize ${theme === value ? "bg-[var(--text)] text-[var(--bg-app)]" : "text-[var(--text-muted)]"}`}
                      aria-pressed={theme === value}
                      onClick={() => setTheme(value)}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-4 text-sm">
                <span className="flex items-center gap-3"><Palette className="h-4 w-4" />Chat color</span>
                <span className="h-5 w-5 rounded-full bg-[#2389e7]" aria-label="Default chat color" />
              </div>
              <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-4 text-sm">
                <span className="flex items-center gap-3"><Laptop className="h-4 w-4" />Zoom level</span>
                <span className="text-[var(--text-muted)]">100%</span>
              </div>
            </div>
          ) : null}

          {section === "privacy" ? (
            <Placeholder title="Privacy" body="Privacy controls are placeholders for this assignment. This clone does not implement Signal Protocol cryptography." />
          ) : null}
          {section === "notifications" ? (
            <Placeholder title="Notifications" body="In-app notifications appear as toasts. System notifications are a placeholder." />
          ) : null}
          {section === "linked" ? <Placeholder title="Linked devices" body="Coming soon." /> : null}
          {section === "about" ? (
            <Placeholder title="About" body="Signal Clone — hiring assignment. Messages persist in SQLite and are delivered over WebSockets." />
          ) : null}
        </div>
      </main>
    </div>
  );
}

function Placeholder({ title, body }: { title: string; body: string }) {
  return (
    <section className="rounded-xl bg-[var(--selected)] p-5">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{body}</p>
    </section>
  );
}
