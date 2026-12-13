"use client";

import { GalleryVertical, Menu, MessageCircle, Phone, Settings } from "lucide-react";
import { useApp } from "@/store/useApp";
import { useState } from "react";

export function NavRail({ onProfile }: { onProfile: () => void }) {
  const { nav, setNav, conversations } = useApp();
  const [expanded, setExpanded] = useState(false);
  const unread = conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0);
  const items = [
    { id: "chats" as const, icon: MessageCircle, label: "Chats" },
    { id: "calls" as const, icon: Phone, label: "Calls" },
    { id: "stories" as const, icon: GalleryVertical, label: "Stories" },
  ];

  return (
    <aside className={`nav-rail ${expanded ? "nav-rail-expanded" : ""}`}>
      <div className="flex flex-1 flex-col items-center gap-1 pt-3">
        <button
          className="nav-item"
          title={expanded ? "Collapse navigation" : "Expand navigation"}
          aria-label={expanded ? "Collapse navigation" : "Expand navigation"}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          <Menu className="h-5 w-5" />
          {expanded ? <span>Menu</span> : null}
        </button>
        {items.map((item) => {
          const Icon = item.icon;
          const selected = nav === item.id;
          return (
            <button
              key={item.id}
              className={`nav-item ${selected ? "nav-item-active" : ""}`}
              title={item.label}
              aria-label={item.label}
              onClick={() => setNav(item.id)}
            >
              <span className="relative">
                <Icon className="h-5 w-5" fill={selected ? "currentColor" : "none"} />
                {item.id === "chats" && unread > 0 ? (
                  <span className="absolute -right-2 -top-2 min-w-[16px] rounded-full bg-[#f44336] px-1 text-[10px] font-semibold text-white">
                    {unread > 9 ? "9+" : unread}
                  </span>
                ) : null}
              </span>
              {expanded ? <span>{item.label}</span> : null}
            </button>
          );
        })}
      </div>
      <button
        className={`nav-item mb-3 ${nav === "settings" ? "nav-item-active" : ""}`}
        title="Settings"
        aria-label="Settings"
        onClick={onProfile}
      >
        <Settings className="h-5 w-5" fill={nav === "settings" ? "currentColor" : "none"} />
        {expanded ? <span>Settings</span> : null}
      </button>
    </aside>
  );
}
