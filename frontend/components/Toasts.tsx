"use client";

import { useApp } from "@/store/useApp";

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="pointer-events-none fixed right-4 top-4 z-[60] space-y-2">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          className="pointer-events-auto w-72 rounded-lg bg-[var(--bg-modal)] p-3 text-left shadow-xl"
          onClick={() => dismissToast(toast.id)}
        >
          <div className="text-sm font-semibold">{toast.title}</div>
          {toast.body ? <div className="mt-1 truncate text-xs text-[var(--text-muted)]">{toast.body}</div> : null}
        </button>
      ))}
    </div>
  );
}
