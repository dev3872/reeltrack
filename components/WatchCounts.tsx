"use client";

import { useEffect, useState } from "react";

interface Row {
  season: number | null;
  episode: number | null;
  count: number;
  lastAt: string;
}

const label = (r: Row) => (r.episode == null ? "Movie" : `${r.season != null ? `S${r.season} ` : ""}E${r.episode}`);

/**
 * "Watched N times" per episode (or for a movie), with a way to set the number by hand.
 * Drop into the title page: <WatchCounts kind={kind} mediaId={id} />
 */
export default function WatchCounts({ kind, mediaId }: { kind: string; mediaId: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    fetch(`/api/autotrack-counts?kind=${encodeURIComponent(kind)}&mediaId=${encodeURIComponent(mediaId)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Status ${r.status}`))))
      .then((d: { counts: Row[] }) => setRows(d.counts))
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, mediaId]);

  async function edit(r: Row) {
    const v = window.prompt(`How many times have you watched ${label(r)}?`, String(r.count));
    if (v == null) return;
    const count = Math.max(0, Math.trunc(Number(v)));
    if (!Number.isFinite(count)) return;
    const res = await fetch("/api/autotrack-counts", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, mediaId, season: r.season, episode: r.episode, count }),
    });
    if (!res.ok) setError("Couldn't save that number.");
    load();
  }

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!rows || rows.length === 0) return null;
  const total = rows.reduce((n, r) => n + r.count, 0);

  return (
    <section className="mt-6">
      <h3 className="text-sm font-semibold">Watch count · {total} in total</h3>
      <ul className="mt-2 grid grid-cols-3 gap-2 text-sm sm:grid-cols-6">
        {rows.map((r) => (
          <li key={`${r.season}-${r.episode}`}>
            <button
              type="button"
              onClick={() => edit(r)}
              className="w-full rounded-md bg-white/5 px-2 py-1 text-left hover:bg-white/10"
              title="Change the number"
            >
              {label(r)} <span className="opacity-70">×{r.count}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
