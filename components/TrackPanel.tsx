"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { STATUSES, STATUS_LABEL, type MediaKind, type WatchEntry, type WatchStatus } from "@/lib/types";

type Season = { season_number: number; episode_count: number };

export function TrackPanel(props: {
  kind: MediaKind;
  mediaId: string;
  title: string;
  poster: string | null;
  date: string | null;
  totalEpisodes?: number | null;
  seasons?: Season[];
  /** Latest episode that has already aired (TV: with its season). Enables "jump to latest". */
  latest?: { season?: number | null; episode: number } | null;
  /** False for titles that aren't out yet: only "Plan to watch" is allowed. */
  released?: boolean;
  /** e.g. "Releases 17 Dec" — shown when not released. */
  releaseText?: string | null;
  /** e.g. "Ep 1181 airs in 27d 3h" — shown when you're caught up. */
  nextAirText?: string | null;
  initial: WatchEntry | null;
  signedIn: boolean;
  returnTo: string;
}) {
  const { kind, mediaId, signedIn } = props;
  const released = props.released !== false;
  const [entry, setEntry] = useState<WatchEntry | null>(props.initial);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [draft, setDraft] = useState<string | null>(null); // episode being typed

  if (!signedIn) {
    return (
      <a
        href={`/auth/login?returnTo=${encodeURIComponent(props.returnTo)}`}
        className="inline-flex w-full items-center justify-center rounded-xl bg-accent px-5 py-3 font-semibold text-ink sm:w-auto"
      >
        Sign in to track this
      </a>
    );
  }

  const seasons = (props.seasons ?? []).filter((s) => s.season_number > 0 && s.episode_count > 0);

  function save(patch: Partial<WatchEntry>) {
    setErr(null);
    const optimistic = { ...(entry ?? baseEntry()), ...patch } as WatchEntry;
    const prev = entry;
    setEntry(optimistic);
    start(async () => {
      const res = await fetch(`/api/watchlist/${kind}/${mediaId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: props.title,
          poster: props.poster,
          date: props.date,
          totalEpisodes: kind === "anime" ? props.totalEpisodes ?? null : null,
          ...patch,
        }),
      }).catch(() => null);
      if (!res?.ok) {
        setEntry(prev);
        const msg = res ? ((await res.json().catch(() => ({}))) as { error?: string }).error : null;
        setErr(res?.status === 401 ? "Your session expired — sign in again." : msg || "Couldn’t save. Check your connection.");
        return;
      }
      const data = (await res.json()) as { entry: WatchEntry };
      setEntry(data.entry);
    });
  }

  function remove() {
    const prev = entry;
    setEntry(null);
    start(async () => {
      const res = await fetch(`/api/watchlist/${kind}/${mediaId}`, { method: "DELETE" }).catch(() => null);
      if (!res?.ok) {
        setEntry(prev);
        setErr("Couldn’t remove. Try again.");
      }
    });
  }

  function baseEntry(): WatchEntry {
    const now = new Date().toISOString();
    return { kind, mediaId, title: props.title, poster: props.poster, date: props.date, status: "plan", addedAt: now, updatedAt: now };
  }

  if (!entry && !released) {
    return (
      <div className="flex flex-col gap-2">
        <button onClick={() => save({ status: "plan" })} className="rounded-xl border border-line bg-panel px-5 py-3 font-semibold sm:self-start">
          + Plan to watch
        </button>
        <p className="text-sm text-muted">{props.releaseText ?? "Not released yet"} · you can mark it watched once it’s out.</p>
        {err && <p className="text-sm text-red-400">{err}</p>}
      </div>
    );
  }

  if (!entry) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row">
        <button onClick={() => save({ status: "plan" })} className="rounded-xl border border-line bg-panel px-5 py-3 font-semibold">
          + Add to my list
        </button>
        <button
          onClick={() =>
            save(
              kind === "movie"
                ? { status: "completed" }
                : { status: "watching", season: kind === "tv" ? seasons[0]?.season_number ?? 1 : null, episode: 0 },
            )
          }
          className="rounded-xl border border-line bg-panel px-5 py-3 font-semibold"
        >
          {kind === "movie" ? "Mark as watched" : "Start watching"}
        </button>
        {err && <p className="text-sm text-red-400">{err}</p>}
      </div>
    );
  }

  const ep = entry.episode ?? 0;
  const curSeason = seasons.find((s) => s.season_number === (entry.season ?? seasons[0]?.season_number)) ?? seasons[0];
  const epMax = kind === "tv" ? curSeason?.episode_count ?? null : props.totalEpisodes ?? null;
  const nextSeason = kind === "tv" && curSeason ? seasons.find((s) => s.season_number > curSeason.season_number) : undefined;
  const startWatching = entry.status === "plan" ? { status: "watching" as const } : {};

  // Highest episode that has aired in the current season (null = no limit known).
  const latest = props.latest;
  const curSeasonNo = curSeason?.season_number ?? entry.season ?? 1;
  const airedCap: number | null = !released
    ? 0
    : !latest
      ? null
      : kind === "tv"
        ? latest.season == null
          ? 0
          : curSeasonNo < latest.season
            ? null
            : curSeasonNo === latest.season
              ? latest.episode
              : 0
        : latest.episode;
  const limit = airedCap === null ? epMax : epMax ? Math.min(epMax, airedCap) : airedCap;
  const caughtUp = airedCap !== null && ep >= airedCap;

  function setEpisode(n: number) {
    if (airedCap !== null && n > airedCap) {
      setErr(props.nextAirText ? `${props.nextAirText} — you can mark it once it’s out.` : `Episode ${airedCap + 1} isn’t out yet.`);
      n = airedCap;
    } else setErr(null);
    const clamped = Math.max(0, limit ? Math.min(limit, n) : n);
    if (clamped !== ep) save({ episode: clamped, ...(clamped > 0 ? startWatching : {}) });
  }
  function commitDraft() {
    if (draft === null) return;
    const n = parseInt(draft, 10);
    setDraft(null);
    if (Number.isFinite(n)) setEpisode(n);
  }

  // "Jump to latest" only when the user is behind what has aired.
  const behind =
    latest &&
    latest.episode > 0 &&
    (kind === "tv"
      ? (entry.season ?? 0) < (latest.season ?? 0) || ((entry.season ?? 0) === (latest.season ?? 0) && ep < latest.episode)
      : ep < latest.episode);

  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">On your list</p>
        {pending && <span className="text-xs text-muted">Saving…</span>}
      </div>

      <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1">
        {STATUSES.map((s: WatchStatus) => (
          <button
            key={s}
            onClick={() => save({ status: s })}
            disabled={!released && (s === "watching" || s === "completed")}
            title={!released && (s === "watching" || s === "completed") ? "Not released yet" : undefined}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-sm disabled:opacity-35 ${entry.status === s ? "border-accent bg-accent font-semibold text-ink" : "border-line text-muted"}`}
          >
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>

      {!released && <p className="mt-3 text-sm text-muted">{props.releaseText ?? "Not released yet"} · you can mark it watched once it’s out.</p>}

      {kind !== "movie" && released && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {kind === "tv" && seasons.length > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted">Season</span>
              <select
                value={curSeason?.season_number}
                onChange={(e) => save({ season: Number(e.target.value), episode: 0 })}
                className="rounded-lg border border-line bg-panel-2 px-2 py-1.5"
              >
                {seasons.map((s) => {
                  const upcoming = !!latest && (latest.season == null || s.season_number > latest.season);
                  return (
                    <option key={s.season_number} value={s.season_number} disabled={upcoming}>
                      {s.season_number}
                      {upcoming ? " (upcoming)" : ""}
                    </option>
                  );
                })}
              </select>
            </label>
          )}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted">Episode</span>
            <button aria-label="Previous episode" onClick={() => setEpisode(ep - 1)} className="h-9 w-9 rounded-lg border border-line text-lg">
              −
            </button>
            <span className="flex items-center gap-1 font-semibold tabular-nums">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={limit ?? undefined}
                aria-label="Episode number — type to jump"
                value={draft ?? String(ep)}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commitDraft}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") {
                    setDraft(null);
                    e.currentTarget.blur();
                  }
                }}
                className="h-9 w-20 rounded-lg border border-line bg-panel-2 px-2 text-center [appearance:textfield] focus:border-accent focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              {epMax ? <span className="text-muted">/ {epMax}</span> : null}
            </span>
            <button
              aria-label={caughtUp ? "Next episode isn’t out yet" : "Next episode"}
              onClick={() => setEpisode(ep + 1)}
              className={`h-9 w-9 rounded-lg text-lg font-bold ${caughtUp ? "bg-panel-2 text-muted" : "bg-accent text-ink"}`}
            >
              +
            </button>
          </div>
          {caughtUp && airedCap !== null && airedCap > 0 && (!epMax || airedCap < epMax || kind === "anime") && (
            <p className="w-full text-xs text-muted">
              You’re caught up{props.nextAirText ? ` · ${props.nextAirText}` : ""}.
            </p>
          )}
          {behind && latest && (
            <button
              onClick={() =>
                save({
                  episode: latest.episode,
                  ...(kind === "tv" && latest.season ? { season: latest.season } : {}),
                  ...startWatching,
                })
              }
              className="rounded-lg border border-accent/60 px-3 py-1.5 text-sm font-medium text-accent hover:bg-accent/10"
            >
              Jump to latest · {kind === "tv" && latest.season ? `S${latest.season} ` : ""}Ep {latest.episode}
            </button>
          )}
          {ep > 0 && (
            <Link
              href={kind === "tv" ? `/title/tv/${mediaId}/episode/s${curSeason?.season_number ?? entry.season ?? 1}e${ep}` : `/title/anime/${mediaId}/episode/${ep}`}
              className="text-sm text-accent underline-offset-2 hover:underline"
            >
              Episode {ep} page &amp; share →
            </Link>
          )}
          {nextSeason && epMax && ep >= epMax && (!latest || (latest.season != null && nextSeason.season_number <= latest.season)) && (
            <button onClick={() => save({ season: nextSeason.season_number, episode: 0 })} className="text-sm text-accent underline">
              Start season {nextSeason.season_number} →
            </button>
          )}
        </div>
      )}

      <div className="mt-4 flex items-center justify-end gap-3">
        <button onClick={remove} className="text-sm text-muted hover:text-red-400">
          Remove
        </button>
      </div>
      {err && <p className="mt-2 text-sm text-red-400">{err}</p>}
    </div>
  );
}
