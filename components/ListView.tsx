"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { STATUSES, STATUS_LABEL, itemHref, type MediaKind, type WatchEntry, type WatchStatus } from "@/lib/types";
import { newEpisodesLabel } from "@/lib/aired-label";
import { NewBadge } from "./UpNext";

type Aired = Record<string, { episode: number; season: number | null }>;
type Sort = "updated" | "new" | "title" | "rating" | "progress" | "added";
const SORTS: { key: Sort; label: string }[] = [
  { key: "updated", label: "Last updated" },
  { key: "new", label: "New episodes first" },
  { key: "title", label: "Title A–Z" },
  { key: "rating", label: "My rating" },
  { key: "progress", label: "Progress" },
  { key: "added", label: "Date added" },
];

const KINDS: { key: MediaKind | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "movie", label: "Movies" },
  { key: "tv", label: "TV" },
  { key: "anime", label: "Anime" },
];

export function ListView({ initial, aired = {} }: { initial: WatchEntry[]; aired?: Aired }) {
  const [entries, setEntries] = useState(initial);
  const [status, setStatus] = useState<WatchStatus>(() => (initial.some((e) => e.status === "watching") ? "watching" : "plan"));
  const [kind, setKind] = useState<MediaKind | "all">("all");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<Sort>("updated");
  const [q, setQ] = useState("");
  const fresh = (e: WatchEntry) => (e.status === "completed" || e.kind === "movie" ? null : newEpisodesLabel(e, aired[`${e.kind}-${e.mediaId}`]));

  const counts = useMemo(() => {
    const c = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<WatchStatus, number>;
    for (const e of entries) if (kind === "all" || e.kind === kind) c[e.status]++;
    return c;
  }, [entries, kind]);

  const needle = q.trim().toLowerCase();
  const progress = (e: WatchEntry) => (e.totalEpisodes ? (e.episode ?? 0) / e.totalEpisodes : e.status === "completed" ? 1 : 0);
  const shown = entries
    .filter((e) => e.status === status && (kind === "all" || e.kind === kind) && (!needle || e.title.toLowerCase().includes(needle)))
    .sort((a, b) => {
      switch (sort) {
        case "title":
          return a.title.localeCompare(b.title);
        case "rating":
          return (b.rating ?? 0) - (a.rating ?? 0) || a.title.localeCompare(b.title);
        case "progress":
          return progress(b) - progress(a);
        case "added":
          return b.addedAt.localeCompare(a.addedAt);
        case "new":
          return Number(!!fresh(b)) - Number(!!fresh(a)) || b.updatedAt.localeCompare(a.updatedAt);
        default:
          return b.updatedAt.localeCompare(a.updatedAt);
      }
    });
  const newCount = entries.filter((e) => e.status === status && fresh(e)).length;

  async function bump(e: WatchEntry) {
    const next = (e.episode ?? 0) + 1;
    if (e.totalEpisodes && next > e.totalEpisodes) return;
    const key = (x: WatchEntry) => x.kind === e.kind && x.mediaId === e.mediaId;
    const patch = { episode: next, ...(e.status === "plan" ? { status: "watching" as const } : {}) };
    setEntries((all) => all.map((x) => (key(x) ? { ...x, ...patch } : x)));
    const res = await fetch(`/api/watchlist/${e.kind}/${e.mediaId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (res?.ok) {
      const { entry } = (await res.json()) as { entry: WatchEntry };
      setEntries((all) => all.map((x) => (key(x) ? entry : x)));
    } else {
      setEntries((all) => all.map((x) => (key(x) ? e : x)));
      const msg = res ? ((await res.json().catch(() => ({}))) as { error?: string }).error : null;
      setNotes((n) => ({ ...n, [`${e.kind}-${e.mediaId}`]: res?.status === 409 && msg ? msg.split(". ")[0] : "Couldn’t save. Try again." }));
    }
  }

  return (
    <div className="pt-4">
      <div className="flex items-baseline justify-between gap-3 px-4 md:px-6">
        <h1 className="text-2xl font-extrabold">My List</h1>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted">{entries.length} titles</span>
          <Link prefetch={false} href="/import" className="font-semibold text-accent hover:underline">
            Import / export
          </Link>
        </div>
      </div>

      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto px-4 md:px-6">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`shrink-0 rounded-full border px-4 py-1.5 text-sm ${status === s ? "border-accent bg-accent font-semibold text-ink" : "border-line bg-panel text-muted"}`}
          >
            {STATUS_LABEL[s]} <span className="opacity-70">{counts[s]}</span>
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 text-sm md:px-6">
        <div className="flex gap-4">
          {KINDS.map((k) => (
            <button key={k.key} onClick={() => setKind(k.key)} className={kind === k.key ? "font-semibold text-white" : "text-muted"}>
              {k.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex w-full items-center gap-2 sm:w-auto">
          <input
            type="search"
            value={q}
            onChange={(ev) => setQ(ev.target.value)}
            placeholder="Search your list"
            aria-label="Search your list"
            className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-panel px-3 text-sm outline-none placeholder:text-muted focus:border-accent sm:w-48 sm:flex-none"
          />
          <select
            value={sort}
            onChange={(ev) => setSort(ev.target.value as Sort)}
            aria-label="Sort"
            className="h-9 rounded-lg border border-line bg-panel px-2 text-sm text-white outline-none focus:border-accent"
          >
            {SORTS.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {newCount > 0 && sort !== "new" && (
        <button onClick={() => setSort("new")} className="mx-4 mt-3 rounded-lg bg-accent-2/15 px-3 py-1.5 text-left text-sm font-medium text-accent-2 md:mx-6">
          {newCount} {newCount === 1 ? "title has" : "titles have"} new episodes · show first
        </button>
      )}

      {shown.length === 0 ? (
        <div className="mx-4 mt-10 text-center text-muted md:mx-6">
          <p>{needle ? `Nothing matching “${q.trim()}”.` : `Nothing in “${STATUS_LABEL[status]}” yet.`}</p>
          <Link prefetch={false} href="/discover" className="mt-3 inline-block text-accent underline">
            Find something to watch
          </Link>
        </div>
      ) : (
        <ul className="mt-5 grid grid-cols-1 gap-3 px-4 sm:grid-cols-2 md:px-6 lg:grid-cols-3">
          {shown.map((e) => (
            <li key={`${e.kind}-${e.mediaId}`} className="flex gap-3 rounded-xl border border-line bg-panel p-2.5">
              <Link prefetch={false} href={itemHref(e)} className="w-16 shrink-0 overflow-hidden rounded-lg bg-panel-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {e.poster && <img src={e.poster} alt="" loading="lazy" className="aspect-[2/3] w-full object-cover" />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start gap-1.5">
                  <Link prefetch={false} href={itemHref(e)} className="line-clamp-2 min-w-0 flex-1 font-semibold leading-snug">
                    {e.title}
                  </Link>
                  {fresh(e) && <NewBadge label={fresh(e)!} />}
                </div>
                <p className="mt-0.5 text-xs uppercase tracking-wide text-muted">
                  {e.kind === "tv" ? "TV" : e.kind}
                  {e.rating ? ` · ★ ${e.rating}/10` : ""}
                </p>
                {e.kind !== "movie" && (
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted">
                        {e.kind === "tv" && e.season ? `S${e.season} · ` : ""}Ep {e.episode ?? 0}
                        {e.totalEpisodes ? ` / ${e.totalEpisodes}` : ""}
                      </p>
                      {e.totalEpisodes ? (
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-panel-2">
                          <div className="h-full bg-accent" style={{ width: `${Math.min(100, ((e.episode ?? 0) / e.totalEpisodes) * 100)}%` }} />
                        </div>
                      ) : null}
                      {notes[`${e.kind}-${e.mediaId}`] && (
                        <p className="mt-1 line-clamp-2 text-xs text-accent-2" role="status">
                          {notes[`${e.kind}-${e.mediaId}`]}
                        </p>
                      )}
                    </div>
                    {(status === "watching" || status === "plan") && (
                      <button onClick={() => bump(e)} className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-ink" aria-label="Watched next episode">
                        +1 ep
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
