"use client";

import Link from "next/link";
import { useState } from "react";
import type { LogView } from "@/lib/social-types";
import type { MediaKind } from "@/lib/types";
import { stars } from "@/lib/format";
import { LogCard } from "./LogCard";

const KIND_LABEL: Record<MediaKind, string> = { anime: "Anime", movie: "Movies", tv: "TV series" };
const KIND_COLOR: Record<MediaKind, string> = { anime: "bg-anime", movie: "bg-movie", tv: "bg-tv" };

type Library = { watching: number; completed: number; plan: number; episodes: number; movies: number };

export function ProfileTabs({
  diary,
  kinds,
  library,
  signedIn,
  isMe,
}: {
  diary: LogView[];
  kinds: { kind: MediaKind; n: number; pct: number }[];
  library?: Library;
  signedIn: boolean;
  isMe: boolean;
}) {
  const [tab, setTab] = useState<"diary" | "reviews" | "stats">("diary");
  const reviews = diary.filter((d) => d.text);

  // Group the diary by month of watching.
  const months = new Map<string, LogView[]>();
  for (const d of diary) {
    const k = new Date(d.watchedAt).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
    months.set(k, [...(months.get(k) ?? []), d]);
  }

  return (
    <section className="mt-6">
      <div role="tablist" className="flex gap-6 border-b border-line px-4 md:px-0">
        {(["diary", "reviews", "stats"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`h-11 border-b-2 text-sm font-semibold capitalize ${tab === t ? "border-accent text-white" : "border-transparent text-muted hover:text-white"}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === "diary" &&
        (diary.length === 0 ? (
          <Empty isMe={isMe} />
        ) : (
          [...months.entries()].map(([month, items]) => (
            <div key={month}>
              <p className="px-4 pb-1 pt-4 text-xs font-bold uppercase tracking-widest text-muted md:px-0">{month}</p>
              {items.map((d) => {
                const dt = new Date(d.watchedAt);
                return (
                  <Link key={d.id} href={`/review/${d.id}`} className="flex items-center gap-3 px-4 py-2 hover:bg-panel md:rounded-xl md:px-2">
                    <div className="w-9 shrink-0 text-center">
                      <p className="text-lg font-bold leading-none">{String(dt.getUTCDate()).padStart(2, "0")}</p>
                      <p className="text-[11px] text-muted">{dt.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" })}</p>
                    </div>
                    <div className="w-9 shrink-0 overflow-hidden rounded-md bg-panel-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {d.poster && <img src={d.poster} alt="" loading="lazy" className="aspect-[2/3] w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{d.title}</p>
                      <p className="truncate text-xs text-muted">
                        {[d.kind === "tv" ? "TV" : d.kind === "movie" ? "Movie" : "Anime", d.rewatch ? "Rewatch" : null, ...d.vibes.slice(0, 1), d.text ? "Review" : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm text-accent-2">{stars(d.rating)}</span>
                  </Link>
                );
              })}
            </div>
          ))
        ))}

      {tab === "reviews" && (reviews.length === 0 ? <Empty isMe={isMe} reviews /> : reviews.map((r) => <LogCard key={r.id} log={r} signedIn={signedIn} showUser={false} />))}

      {tab === "stats" && (
        <div className="space-y-4 px-4 pt-5 md:px-0">
          {library && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  [library.episodes, "Episodes watched"],
                  [library.movies, "Movies watched"],
                  [library.completed, "Completed"],
                  [library.watching, "Watching now"],
                ] as const
              ).map(([n, label]) => (
                <div key={label} className="rounded-2xl bg-panel p-3">
                  <p className="text-xl font-bold tabular-nums">{n.toLocaleString("en")}</p>
                  <p className="text-xs text-muted">{label}</p>
                </div>
              ))}
            </div>
          )}
          <h3 className="pt-1 text-sm font-bold">Diary by type</h3>
          {kinds.map((k) => (
            <div key={k.kind}>
              <div className="flex justify-between text-sm">
                <span>{KIND_LABEL[k.kind]}</span>
                <span className="text-muted">
                  {k.n} logged · {k.pct}%
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-panel-2">
                <div className={`h-full ${KIND_COLOR[k.kind]}`} style={{ width: `${k.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Empty({ isMe, reviews = false }: { isMe: boolean; reviews?: boolean }) {
  return (
    <div className="mx-4 mt-6 rounded-2xl border border-line bg-panel p-5 text-sm text-muted md:mx-0">
      {isMe ? (
        <>
          {reviews ? "Your written reviews will show up here." : "Your diary is empty."}{" "}
          <Link href="/log" className="font-semibold text-accent">
            Log something you watched
          </Link>
        </>
      ) : reviews ? (
        "No reviews yet."
      ) : (
        "Nothing logged yet."
      )}
    </div>
  );
}
