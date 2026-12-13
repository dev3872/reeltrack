"use client";

import Link from "next/link";
import { useState } from "react";
import { itemHref, type WatchEntry } from "@/lib/types";
import { newEpisodesLabel } from "@/lib/aired-label";

type Aired = Record<string, { episode: number; season: number | null }>;

/** Horizontal cards for shows/anime in progress, with one-tap "+1 episode". */
export function UpNext({ entries, aired = {} }: { entries: WatchEntry[]; aired?: Aired }) {
  const [list, setList] = useState(entries);
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function bump(e: WatchEntry) {
    const next = (e.episode ?? 0) + 1;
    if (e.totalEpisodes && next > e.totalEpisodes) return;
    const key = (x: WatchEntry) => x.kind === e.kind && x.mediaId === e.mediaId;
    setList((all) => all.map((x) => (key(x) ? { ...x, episode: next } : x)));
    const res = await fetch(`/api/watchlist/${e.kind}/${e.mediaId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ episode: next }),
    }).catch(() => null);
    if (res?.ok) {
      const { entry } = (await res.json()) as { entry: WatchEntry };
      setList((all) => all.map((x) => (key(x) ? entry : x)));
    } else {
      setList((all) => all.map((x) => (key(x) ? e : x)));
      const msg = res ? ((await res.json().catch(() => ({}))) as { error?: string }).error : null;
      setNotes((n) => ({ ...n, [`${e.kind}-${e.mediaId}`]: res?.status === 409 && msg ? msg.split(". ")[0] : "Couldn’t save. Try again." }));
    }
  }

  return (
    <div className="no-scrollbar mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:px-0">
      {list.map((e) => {
        const ep = e.episode ?? 0;
        const pct = e.totalEpisodes ? Math.min(100, (ep / e.totalEpisodes) * 100) : null;
        const done = e.status === "completed";
        const fresh = done ? null : newEpisodesLabel(e, aired[`${e.kind}-${e.mediaId}`]);
        return (
          <div key={`${e.kind}-${e.mediaId}`} className="flex w-[272px] shrink-0 snap-start gap-3 rounded-2xl border border-line bg-panel p-2.5">
            <Link prefetch={false} href={itemHref(e)} className="w-14 shrink-0 overflow-hidden rounded-lg bg-panel-2" aria-label={e.title}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {e.poster && <img src={e.poster} alt="" loading="lazy" className="aspect-[2/3] w-full object-cover" />}
            </Link>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex min-w-0 items-center gap-1.5">
                <Link prefetch={false} href={itemHref(e)} className="truncate text-sm font-semibold hover:underline">
                  {e.title}
                </Link>
                {fresh && <NewBadge label={fresh} />}
              </div>
              {notes[`${e.kind}-${e.mediaId}`] ? (
                <p className="mt-0.5 line-clamp-2 text-xs text-accent-2" role="status">
                  {notes[`${e.kind}-${e.mediaId}`]}
                </p>
              ) : (
              <p className="mt-0.5 text-xs text-muted">
                {done ? "Finished" : `${e.kind === "tv" && e.season ? `S${e.season} · ` : ""}Ep ${ep}${e.totalEpisodes ? ` of ${e.totalEpisodes}` : ""}`}
              </p>
              )}
              <div className="mt-auto flex items-center gap-2 pt-2">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-panel-2">
                  {pct !== null && <div className="h-full bg-accent" style={{ width: `${pct}%` }} />}
                </div>
                {done ? (
                  <Link prefetch={false} href={`/log/${e.kind}/${e.mediaId}`} className="h-8 rounded-lg bg-panel-2 px-2.5 text-xs font-bold leading-8 text-white">
                    Rate it
                  </Link>
                ) : (
                  <button onClick={() => bump(e)} aria-label={`Mark episode ${ep + 1} of ${e.title} watched`} className="h-8 rounded-lg bg-accent px-2.5 text-xs font-bold text-ink">
                    +1 ep
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function NewBadge({ label }: { label: string }) {
  return <span className="shrink-0 rounded-md bg-accent-2 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-ink">{label}</span>;
}
