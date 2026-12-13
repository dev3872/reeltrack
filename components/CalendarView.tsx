"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { itemHref, type MediaKind } from "@/lib/types";

export type CalEvent = {
  kind: MediaKind;
  mediaId: string;
  title: string;
  poster: string | null;
  label: string;
  date?: string; // YYYY-MM-DD (day-precision, e.g. TMDB)
  at?: number; // epoch ms (exact time, e.g. AniList)
};

/** "Add to Google Calendar / Apple Calendar" for the private .ics feed. */
function Subscribe({ feedUrl }: { feedUrl: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const webcal = feedUrl.replace(/^https?:\/\//, "webcal://");
  return (
    <div className="mt-4 rounded-2xl border border-line bg-panel p-3">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center justify-between text-left text-sm font-semibold">
        <span>Add to your calendar app</span>
        <span className="text-muted">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-3 text-sm">
          <p className="text-muted">New episodes and releases from your list show up in your calendar and update by themselves.</p>
          <div className="flex flex-wrap gap-2">
            <a href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`} target="_blank" rel="noreferrer" className="rounded-lg bg-accent px-3 py-2 font-bold text-ink">
              Google Calendar
            </a>
            <a href={webcal} className="rounded-lg border border-line px-3 py-2 font-semibold hover:border-white/30">
              Apple / Outlook
            </a>
            <button
              onClick={() => navigator.clipboard?.writeText(feedUrl).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))}
              className="rounded-lg border border-line px-3 py-2 font-semibold hover:border-white/30"
            >
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
          <p className="text-xs text-muted">This link is private to you. Anyone with it can see what’s on your calendar.</p>
        </div>
      )}
    </div>
  );
}

const DOT = { movie: "bg-movie", tv: "bg-tv", anime: "bg-anime" } as const;

function localDay(e: CalEvent) {
  if (e.at) {
    const d = new Date(e.at);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  return e.date!;
}

function dayLabel(day: string) {
  const now = new Date();
  const t = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const tm = new Date(now.getTime() + 86400000);
  const tomorrow = `${tm.getFullYear()}-${String(tm.getMonth() + 1).padStart(2, "0")}-${String(tm.getDate()).padStart(2, "0")}`;
  if (day === t) return "Today";
  if (day === tomorrow) return "Tomorrow";
  return new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short", year: "numeric" });
}

export function CalendarView({ events, tracked, feedUrl }: { events: CalEvent[]; tracked: number; feedUrl?: string | null }) {
  // Group on the client so anime air times land on the viewer's local day.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const groups = new Map<string, CalEvent[]>();
  for (const e of [...events].sort((a, b) => (a.at ?? Date.parse(`${a.date}T00:00:00`)) - (b.at ?? Date.parse(`${b.date}T00:00:00`)))) {
    const k = localDay(e);
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }

  return (
    <div className="px-4 pt-4 md:px-6">
      <h1 className="text-2xl font-extrabold">Calendar</h1>
      <p className="mt-1 text-sm text-muted">Upcoming releases and episodes from the {tracked} titles you’re watching or planning to watch.</p>
      {feedUrl && <Subscribe feedUrl={feedUrl} />}

      {!mounted ? (
        <p className="mt-6 text-sm text-muted">Loading schedule…</p>
      ) : events.length === 0 ? (
        <div className="mt-10 text-center text-muted">
          <p>Nothing scheduled yet.</p>
          <Link prefetch={false} href="/discover?tab=movie" className="mt-3 inline-block text-accent underline">
            Add upcoming movies or airing shows to your list
          </Link>
        </div>
      ) : (
        <ol className="mt-6 space-y-6">
          {[...groups.entries()].map(([day, list]) => (
            <li key={day}>
              <h2 className="sticky top-12 z-10 -mx-4 bg-ink/90 px-4 py-1.5 text-sm font-bold text-accent backdrop-blur md:top-16 md:-mx-6 md:px-6">
                {dayLabel(day)}
              </h2>
              <ul className="mt-2 space-y-2">
                {list.map((e) => (
                  <li key={`${e.kind}-${e.mediaId}-${e.label}`}>
                    <Link prefetch={false} href={itemHref(e)} className="flex items-center gap-3 rounded-xl border border-line bg-panel p-2 hover:border-accent/60">
                      <div className="w-11 shrink-0 overflow-hidden rounded-md bg-panel-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {e.poster && <img src={e.poster} alt="" loading="lazy" className="aspect-[2/3] w-full object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{e.title}</p>
                        <p className="truncate text-sm text-muted">{e.label}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted">
                        <span className={`h-2 w-2 rounded-full ${DOT[e.kind]}`} />
                        {e.at && <span>{new Date(e.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
