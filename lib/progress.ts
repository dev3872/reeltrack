import "server-only";
import { animeAiringState } from "./anilist";
import { releaseInfo } from "./release";
import type { WatchEntry } from "./types";

/** What has aired for a title in progress; the client works out "N new" against the live episode count. */
export interface Aired {
  /** Latest aired episode (in `season` for TV). */
  episode: number;
  season: number | null;
}
export const entryKey = (e: { kind: string; mediaId: string }) => `${e.kind}-${e.mediaId}`;

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]).catch(() => undefined);
  }));
}

/** Latest aired episode for each TV/anime entry being watched (or on hold). Missing = unknown. */
export async function airedFor(entries: WatchEntry[]): Promise<Record<string, Aired>> {
  const active = entries.filter((e) => e.kind !== "movie" && (e.status === "watching" || e.status === "on_hold")).slice(0, 60);
  const out: Record<string, Aired> = {};
  const anime = active.filter((e) => e.kind === "anime");
  const tv = active.filter((e) => e.kind === "tv").slice(0, 30);
  await Promise.all([
    anime.length
      ? animeAiringState(anime.map((e) => e.mediaId))
          .then((m) => {
            for (const e of anime) {
              const s = m.get(e.mediaId);
              if (s?.latest != null) out[entryKey(e)] = { episode: s.latest, season: null };
            }
          })
          .catch(() => undefined)
      : Promise.resolve(),
    pool(tv, 6, async (e) => {
      const r = await releaseInfo("tv", e.mediaId);
      if (r.latest && r.latest.season !== null) out[entryKey(e)] = { episode: r.latest.episode, season: r.latest.season };
    }),
  ]);
  return out;
}
