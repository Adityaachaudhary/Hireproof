"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { localDay } from "@/lib/practice/dates";
import type { Rating } from "@/lib/practice/srs";

/**
 * Buffers flashcard ratings and saves them in batches through
 * POST /api/reviews: every FLUSH_EVERY ratings, when the round ends, and
 * when the page is hidden or closed (keepalive request). A 30-card round
 * costs ~3 requests instead of 30.
 */

export const FLUSH_EVERY = 10;
const MAX_BATCH = 50;

interface PendingReview {
  kit_id: string;
  card_id: string;
  rating: Rating;
  reviewed_at: string;
}

export type SyncState = "idle" | "saving" | "error";

export function useReviewSync() {
  const buffer = useRef<PendingReview[]>([]);
  const inFlight = useRef(false);
  const [pending, setPending] = useState(0);
  const [state, setState] = useState<SyncState>("idle");

  const send = useCallback(async (items: PendingReview[], keepalive = false): Promise<boolean> => {
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day: localDay(), reviews: items }),
        keepalive,
      });
      // 4xx other than auth means the cards are gone or invalid: drop them rather than retry forever.
      return res.ok || (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 429);
    } catch {
      return false;
    }
  }, []);

  const flush = useCallback(async (): Promise<boolean> => {
    if (inFlight.current || buffer.current.length === 0) return buffer.current.length === 0;
    inFlight.current = true;
    setState("saving");
    const batch = buffer.current.slice(0, MAX_BATCH);
    const ok = await send(batch);
    if (ok) buffer.current = buffer.current.slice(batch.length);
    inFlight.current = false;
    setPending(buffer.current.length);
    setState(ok ? "idle" : "error");
    // More arrived while saving? Send them too.
    if (ok && buffer.current.length >= FLUSH_EVERY) return flush();
    return ok;
  }, [send]);

  const record = useCallback(
    (kitId: string, cardId: string, rating: Rating) => {
      buffer.current.push({ kit_id: kitId, card_id: cardId, rating, reviewed_at: new Date().toISOString() });
      setPending(buffer.current.length);
      if (buffer.current.length >= FLUSH_EVERY) void flush();
    },
    [flush]
  );

  // Last-chance save when the tab is hidden/closed or the component unmounts.
  useEffect(() => {
    function sendNow() {
      if (buffer.current.length === 0 || inFlight.current) return;
      const batch = buffer.current.slice(0, MAX_BATCH);
      buffer.current = buffer.current.slice(batch.length);
      void send(batch, true);
    }
    function onVisibility() {
      if (document.visibilityState === "hidden") sendNow();
    }
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (buffer.current.length > 0 && inFlight.current) {
        e.preventDefault();
        e.returnValue = "";
      }
      sendNow();
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", sendNow);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", sendNow);
      window.removeEventListener("beforeunload", onBeforeUnload);
      sendNow();
    };
  }, [send]);

  return { record, flush, pending, state };
}
