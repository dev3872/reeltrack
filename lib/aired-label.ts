import type { WatchEntry } from "./types";

/** Shared by server and client: "3 new", "New season" or null when caught up / unknown. */
export function newEpisodesLabel(e: Pick<WatchEntry, "kind" | "season" | "episode">, aired: { episode: number; season: number | null } | undefined) {
  if (!aired) return null;
  const ep = e.episode ?? 0;
  if (e.kind === "tv" && aired.season !== null) {
    const s = e.season ?? 1;
    if (aired.season > s) return ep > 0 ? "New season" : null;
    if (aired.season < s) return null;
  }
  const n = aired.episode - ep;
  return n > 0 ? `${n} new` : null;
}
