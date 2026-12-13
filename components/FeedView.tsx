"use client";

import Link from "next/link";
import { useState } from "react";
import type { LogView, PublicProfile } from "@/lib/social-types";
import { LogCard } from "./LogCard";
import { Avatar } from "./Avatar";
import { FollowButton } from "./FollowButton";
import { PostSkeleton } from "./Skeleton";

type Scope = "friends" | "everyone";
type Suggestion = { user: PublicProfile; last: string; logs: number };

export function FeedView({ initial, initialCursor, suggestions }: { initial: LogView[]; initialCursor: string | null; suggestions: Suggestion[] }) {
  const [scope, setScope] = useState<Scope>("friends");
  const [items, setItems] = useState(initial);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load(next: Scope, before?: string | null) {
    setLoading(true);
    setError(null);
    const qs = new URLSearchParams({ scope: next, ...(before ? { before } : {}) });
    const res = await fetch(`/api/feed?${qs}`).catch(() => null);
    if (!res?.ok) {
      setError("Couldn’t load the feed. Pull to refresh or try again.");
      setLoading(false);
      return;
    }
    const d = (await res.json()) as { items: LogView[]; nextCursor: string | null };
    setItems((prev) => (before ? [...prev, ...d.items] : d.items));
    setCursor(d.nextCursor);
    setLoading(false);
  }

  function pick(next: Scope) {
    if (next === scope) return;
    setScope(next);
    setItems([]);
    load(next);
  }

  const onlyMine = items.length > 0 && items.every((i) => i.mine);

  return (
    <section className="mt-6">
      <div role="tablist" className="mx-4 flex gap-1.5 rounded-2xl bg-panel p-1 md:mx-0 md:max-w-sm">
        {(["friends", "everyone"] as Scope[]).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={scope === s}
            onClick={() => pick(s)}
            className={`h-10 flex-1 rounded-xl text-sm font-semibold capitalize transition ${scope === s ? "bg-accent text-ink" : "text-muted hover:text-white"}`}
          >
            {s === "friends" ? "Following" : "Everyone"}
          </button>
        ))}
      </div>

      {error && <p className="mx-4 mt-4 text-sm text-red-300 md:mx-0">{error}</p>}

      <div className="mt-1">
        {items.map((l) => (
          <LogCard key={l.id} log={l} signedIn />
        ))}
      </div>

      {loading && (
        <div role="status" aria-busy="true">
          <span className="sr-only">Loading…</span>
          <PostSkeleton />
          <PostSkeleton />
          {items.length === 0 && <PostSkeleton />}
        </div>
      )}

      {!loading && cursor && (
        <div className="px-4 py-4 text-center md:px-0">
          <button onClick={() => load(scope, cursor)} className="h-10 rounded-full border border-line px-5 text-sm font-semibold hover:border-accent">
            Load more
          </button>
        </div>
      )}

      {!loading && (items.length === 0 || (scope === "friends" && onlyMine)) && (
        <div className="mx-4 mt-4 rounded-2xl border border-line bg-panel p-5 md:mx-0">
          <h3 className="font-bold">{scope === "friends" ? "Follow people to fill your feed" : "No public reviews yet"}</h3>
          <p className="mt-1 text-sm text-muted">
            {scope === "friends"
              ? "You’ll see their ratings, reviews and what they’re watching here."
              : "Be the first: log something you watched and share it with everyone."}
          </p>
          {scope === "friends" && suggestions.length > 0 && (
            <ul className="mt-4 space-y-3">
              {suggestions.map((s) => (
                <li key={s.user.id} className="flex items-center gap-3">
                  <Link prefetch={false} href={`/u/${s.user.handle}`}>
                    <Avatar user={s.user} size={40} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link prefetch={false} href={`/u/${s.user.handle}`} className="block truncate font-semibold hover:underline">
                      {s.user.name}
                    </Link>
                    <p className="truncate text-xs text-muted">Recently: {s.last}</p>
                  </div>
                  <FollowButton userId={s.user.id} following={false} signedIn small />
                </li>
              ))}
            </ul>
          )}
          <Link prefetch={false} href="/log" className="mt-4 inline-flex h-10 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-ink">
            Log a watch
          </Link>
        </div>
      )}
    </section>
  );
}
