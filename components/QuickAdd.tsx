"use client";

import { useState } from "react";
import type { MediaKind } from "@/lib/types";
import { IconCheck, IconPlus } from "./Icons";

/** Small round button on a poster: adds the title to "Plan to watch" (or removes it). */
export function QuickAdd(props: { kind: MediaKind; id: string; title: string; poster: string | null; date?: string | null; saved: boolean; signedIn: boolean }) {
  const [saved, setSaved] = useState(props.saved);
  const [busy, setBusy] = useState(false);

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!props.signedIn) {
      window.location.href = `/auth/login?returnTo=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      return;
    }
    if (busy) return;
    setBusy(true);
    const next = !saved;
    setSaved(next);
    const url = `/api/watchlist/${props.kind}/${props.id}`;
    const res = await fetch(
      url,
      next
        ? {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "plan", title: props.title, poster: props.poster, date: props.date ?? null }),
          }
        : { method: "DELETE" },
    ).catch(() => null);
    if (!res?.ok) setSaved(!next);
    setBusy(false);
  }

  return (
    <button
      onClick={toggle}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${props.title} from my list` : `Add ${props.title} to my list`}
      className={`absolute bottom-1.5 right-1.5 flex h-9 w-9 items-center justify-center rounded-full shadow-lg transition ${
        saved ? "bg-accent text-ink" : "bg-ink/80 text-white hover:bg-accent hover:text-ink"
      }`}
    >
      {saved ? <IconCheck className="h-4 w-4" /> : <IconPlus className="h-4 w-4" />}
    </button>
  );
}
