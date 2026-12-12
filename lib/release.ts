import "server-only";
import { tmdb } from "./tmdb";
import type { MediaKind } from "./types";

/**
 * What has actually been released for a title, used to stop people logging things that aren't out yet.
 * Checked with short cache times so a newly aired episode unlocks quickly.
 */
export interface ReleaseInfo {
  kind: MediaKind;
  /** The title itself is out (movie released / show premiered / anime started). */
  released: boolean;
  /** ISO date (movie release / first air / anime start), if known. */
  releaseDate: string | null;
  /** Latest aired episode. null = unknown (we then don't block). episode 0 = nothing aired yet. */
  latest: { season: number | null; episode: number } | null;
  /** Next episode to air, if scheduled. `at` is an ISO date or date-time. */
  next: { season: number | null; episode: number; at: string | null } | null;
}

// A day of slack so time zones never block someone who watched it today in their country.
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

export async function releaseInfo(kind: MediaKind, id: string): Promise<ReleaseInfo> {
  if (kind === "movie") {
    const d = await tmdb<{ release_date?: string; status?: string }>(`/movie/${encodeURIComponent(id)}`, {}, 60 * 60);
    const date = d.release_date || null;
    return { kind, released: !!date && date <= tomorrow(), releaseDate: date, latest: null, next: null };
  }
  if (kind === "tv") {
    type Ep = { air_date: string | null; season_number: number; episode_number: number } | null;
    const d = await tmdb<{ first_air_date?: string; last_episode_to_air?: Ep; next_episode_to_air?: Ep }>(`/tv/${encodeURIComponent(id)}`, {}, 60 * 15);
    const first = d.first_air_date || null;
    const last = d.last_episode_to_air;
    const next = d.next_episode_to_air;
    return {
      kind,
      released: !!last || (!!first && first <= tomorrow()),
      releaseDate: first,
      latest: last ? { season: last.season_number, episode: last.episode_number } : { season: null, episode: 0 },
      next: next ? { season: next.season_number, episode: next.episode_number, at: next.air_date } : null,
    };
  }
  // anime (AniList)
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      query: `query ($id: Int) { Media(id: $id, type: ANIME) { status episodes startDate { year month day } nextAiringEpisode { episode airingAt } } }`,
      variables: { id: Number(id) },
    }),
    next: { revalidate: 60 * 10 },
  });
  const json = (await res.json().catch(() => null)) as {
    data?: { Media: { status: string | null; episodes: number | null; startDate: { year: number | null; month: number | null; day: number | null }; nextAiringEpisode: { episode: number; airingAt: number } | null } };
  } | null;
  const m = json?.data?.Media;
  if (!res.ok || !m) throw new Error(`AniList ${res.status}`);
  const start = m.startDate?.year ? `${m.startDate.year}-${String(m.startDate.month ?? 1).padStart(2, "0")}-${String(m.startDate.day ?? 1).padStart(2, "0")}` : null;
  const latest = m.nextAiringEpisode
    ? m.nextAiringEpisode.episode - 1
    : m.status === "NOT_YET_RELEASED"
      ? 0
      : m.status === "FINISHED" && m.episodes
        ? m.episodes
        : null; // airing but no schedule: unknown
  return {
    kind,
    released: m.status !== "NOT_YET_RELEASED" && (m.status !== null || (!!start && start <= tomorrow())),
    releaseDate: start,
    latest: latest === null ? null : { season: null, episode: latest },
    next: m.nextAiringEpisode ? { season: null, episode: m.nextAiringEpisode.episode, at: new Date(m.nextAiringEpisode.airingAt * 1000).toISOString() } : null,
  };
}

/** Has this episode aired? Unknown → true (we never block on missing data). */
export function isAired(info: ReleaseInfo, season: number | null | undefined, episode: number) {
  if (episode <= 0) return true;
  if (!info.released) return false;
  const l = info.latest;
  if (!l) return true;
  if (info.kind === "tv") {
    if (l.season === null) return false; // nothing aired yet
    const s = season ?? 1;
    return s < l.season || (s === l.season && episode <= l.episode);
  }
  return episode <= l.episode;
}

/** "airs 3 Jan" / "airs in 27d 3h" for messages. */
export function airsLabel(at: string | null) {
  if (!at) return "hasn’t aired yet";
  const t = new Date(at.length === 10 ? `${at}T00:00:00Z` : at).getTime();
  const s = Math.round((t - Date.now()) / 1000);
  if (s <= 0) return "airs soon";
  if (s < 60 * 86400 && at.length > 10) {
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    return `airs in ${d ? `${d}d ` : ""}${h}h`;
  }
  return `airs ${new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: new Date(t).getFullYear() !== new Date().getFullYear() ? "numeric" : undefined, timeZone: at.length === 10 ? "UTC" : "Asia/Kolkata" })}`;
}
