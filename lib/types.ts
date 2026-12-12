export type MediaKind = "movie" | "tv" | "anime";

/** A title normalised across TMDB and AniList so the UI can treat them the same. */
export interface MediaItem {
  kind: MediaKind;
  id: string; // TMDB id for movie/tv, AniList id for anime
  title: string;
  poster: string | null;
  backdrop?: string | null;
  date?: string | null; // ISO date: release / first air / start date
  overview?: string | null;
  score?: number | null; // 0–10
  badge?: string | null; // e.g. "Ep 5 in 2d"
}

export const STATUSES = ["watching", "plan", "completed", "on_hold", "dropped"] as const;
export type WatchStatus = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<WatchStatus, string> = {
  watching: "Watching",
  plan: "Plan to watch",
  completed: "Completed",
  on_hold: "On hold",
  dropped: "Dropped",
};

export interface WatchEntry {
  kind: MediaKind;
  mediaId: string;
  title: string;
  poster: string | null;
  date?: string | null;
  status: WatchStatus;
  season?: number | null; // TV only
  episode?: number | null; // TV / anime
  totalEpisodes?: number | null;
  rating?: number | null; // 1–10
  notes?: string | null;
  addedAt: string;
  updatedAt: string;
}

export function isKind(v: string): v is MediaKind {
  return v === "movie" || v === "tv" || v === "anime";
}

export function isStatus(v: unknown): v is WatchStatus {
  return typeof v === "string" && (STATUSES as readonly string[]).includes(v);
}

export function itemHref(item: { kind: MediaKind; id?: string; mediaId?: string }) {
  return `/title/${item.kind}/${item.id ?? item.mediaId}`;
}
