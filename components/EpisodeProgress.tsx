"use client";

import { useState } from "react";
import type { MediaKind } from "@/lib/types";
import { IconCheck } from "./Icons";

/** "I've watched up to here" — sets list progress to this episode. */
export function EpisodeProgress(props: {
  kind: MediaKind;
  mediaId: string;
  title: string;
  poster: string | null;
  season: number | null;
  episode: number;
  totalEpisodes: number | null;
  current: { season: number | null; episode: number | null } | null;
  signedIn: boolean;
  returnTo: string;
  /** False when this episode hasn't aired yet. */
  aired?: boolean;
  /** e.g. "Airs in 27d 3h" */
  airsText?: string | null;
}) {
  const reached =
    props.current?.episode != null &&
    (props.kind === "tv"
      ? (props.current.season ?? 0) > (props.season ?? 0) || ((props.current.season ?? 0) === (props.season ?? 0) && props.current.episode >= props.episode)
      : props.current.episode >= props.episode);
  const [done, setDone] = useState(reached);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (props.aired === false) {
    return (
      <span aria-disabled="true" className="flex h-12 flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-line bg-panel px-4 text-center text-sm font-semibold text-muted">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4 shrink-0" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" strokeLinecap="round" />
        </svg>
        {props.airsText ?? "Not out yet"}
      </span>
    );
  }

  if (!props.signedIn) {
    return (
      <a href={`/auth/login?returnTo=${encodeURIComponent(props.returnTo)}`} className="flex h-12 flex-1 items-center justify-center rounded-xl bg-accent px-5 font-bold text-ink">
        Sign in to track
      </a>
    );
  }

  async function mark() {
    setBusy(true);
    const res = await fetch(`/api/watchlist/${props.kind}/${props.mediaId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "watching",
        title: props.title,
        poster: props.poster,
        episode: props.episode,
        ...(props.kind === "tv" ? { season: props.season } : { totalEpisodes: props.totalEpisodes }),
      }),
    }).catch(() => null);
    if (res?.ok) setDone(true);
    else setErr(res ? ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn’t save" : "Couldn’t save");
    setBusy(false);
  }

  return done ? (
    <span className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-accent/60 px-5 font-semibold text-accent">
      <IconCheck className="h-4 w-4" /> Watched
    </span>
  ) : (
    <span className="flex flex-1 flex-col gap-1">
    <button onClick={mark} disabled={busy} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 font-bold text-ink disabled:opacity-60">
      <IconCheck className="h-4 w-4" /> {busy ? "Saving…" : "Watched up to here"}
    </button>
    {err && <span className="text-xs text-red-300">{err}</span>}
    </span>
  );
}
