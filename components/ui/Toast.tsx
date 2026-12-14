"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { cn } from "@/lib/utils/cn";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastApi {
  show: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const GLYPH: Record<ToastKind, string> = { success: "●", error: "✕", info: "○" };
const DURATION_MS = 4500;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (message: string, kind: ToastKind = "info") => {
      const id = nextId.current++;
      setItems((list) => [...list.slice(-3), { id, kind, message }]);
      setTimeout(() => dismiss(id), DURATION_MS);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div
        aria-live="polite"
        className="fixed z-[60] bottom-16 md:bottom-6 right-4 left-4 sm:left-auto flex flex-col gap-2 items-stretch sm:items-end pointer-events-none"
      >
        {items.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex items-start gap-3 min-w-[260px] max-w-sm px-4 py-3 rounded-lg border border-l-4 bg-surface text-ink-950 text-sm font-sans shadow-pop animate-[toast-in_180ms_ease-out]",
              t.kind === "error" && "border-ink-200 border-l-danger",
              t.kind === "success" && "border-ink-200 border-l-success",
              t.kind === "info" && "border-ink-200 border-l-accent"
            )}
          >
            <span
              aria-hidden
              className={cn(
                "mt-px",
                t.kind === "error" && "text-danger",
                t.kind === "success" && "text-success",
                t.kind === "info" && "text-accent"
              )}
            >
              {GLYPH[t.kind]}
            </span>
            <p className="flex-1 leading-snug">{t.message}</p>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => dismiss(t.id)}
              className="opacity-60 hover:opacity-100 text-xs"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** Falls back to a no-op so a component rendered outside the provider never crashes. */
export function useToast(): ToastApi {
  return useContext(ToastContext) ?? { show: () => {} };
}
