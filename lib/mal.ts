import "server-only";

/**
 * MyAnimeList community stats for an anime, read live from the official MAL API v2.
 *
 * MAL's API agreement asks apps not to keep MAL content on their servers, so this is only
 * fetched on page view (Next's fetch cache holds it for a few hours) and never written to MongoDB.
 * Without MAL_CLIENT_ID set, or if MAL is slow or down, it quietly returns null.
 */
export interface MalStats {
  id: number;
  mean: number | null;
  rank: number | null;
  popularity: number | null;
  members: number | null;
  scoredBy: number | null;
  url: string;
}

export async function malStats(idMal: number | null | undefined): Promise<MalStats | null> {
  const clientId = process.env.MAL_CLIENT_ID?.trim();
  if (!clientId || !idMal) return null;
  try {
    const res = await fetch(`https://api.myanimelist.net/v2/anime/${idMal}?fields=mean,rank,popularity,num_list_users,num_scoring_users`, {
      headers: { "X-MAL-CLIENT-ID": clientId, Accept: "application/json" },
      next: { revalidate: 60 * 60 * 6 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { id: number; mean?: number; rank?: number; popularity?: number; num_list_users?: number; num_scoring_users?: number };
    return {
      id: j.id ?? idMal,
      mean: typeof j.mean === "number" ? j.mean : null,
      rank: typeof j.rank === "number" ? j.rank : null,
      popularity: typeof j.popularity === "number" ? j.popularity : null,
      members: typeof j.num_list_users === "number" ? j.num_list_users : null,
      scoredBy: typeof j.num_scoring_users === "number" ? j.num_scoring_users : null,
      url: `https://myanimelist.net/anime/${idMal}`,
    };
  } catch {
    return null;
  }
}

/** 2412345 → "2.4M" */
export function compact(n: number) {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}
