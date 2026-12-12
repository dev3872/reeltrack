import "server-only";
import type { MediaItem } from "./types";

const ENDPOINT = "https://graphql.anilist.co";

export class AniListError extends Error {
  constructor(message: string, public status = 0) {
    super(message);
  }
}

async function gql<T>(query: string, variables: Record<string, unknown>, revalidate = 60 * 60): Promise<T> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    next: { revalidate },
  });
  const json = (await res.json().catch(() => null)) as { data?: T; errors?: { message: string }[] } | null;
  if (!res.ok || !json?.data) {
    throw new AniListError(`AniList ${res.status}: ${json?.errors?.[0]?.message ?? "request failed"}`, res.status);
  }
  return json.data;
}

export type Season = "WINTER" | "SPRING" | "SUMMER" | "FALL";

export function seasonOf(d = new Date()): { season: Season; year: number } {
  const m = d.getUTCMonth(); // 0-11
  const season: Season = m < 3 ? "WINTER" : m < 6 ? "SPRING" : m < 9 ? "SUMMER" : "FALL";
  return { season, year: d.getUTCFullYear() };
}

export function nextSeason(d = new Date()) {
  const { season, year } = seasonOf(d);
  const order: Season[] = ["WINTER", "SPRING", "SUMMER", "FALL"];
  const i = order.indexOf(season);
  return i === 3 ? { season: "WINTER" as Season, year: year + 1 } : { season: order[i + 1], year };
}

export const seasonLabel = (s: Season, y: number) => `${s[0]}${s.slice(1).toLowerCase()} ${y}`;

const CARD_FIELDS = `
  id
  title { english romaji }
  coverImage { large extraLarge }
  bannerImage
  startDate { year month day }
  averageScore
  episodes
  format
  status
  nextAiringEpisode { airingAt episode timeUntilAiring }
`;

interface RawMedia {
  id: number;
  title: { english: string | null; romaji: string | null };
  coverImage: { large: string | null; extraLarge: string | null };
  bannerImage: string | null;
  startDate: { year: number | null; month: number | null; day: number | null };
  averageScore: number | null;
  episodes: number | null;
  format: string | null;
  status: string | null;
  nextAiringEpisode: { airingAt: number; episode: number; timeUntilAiring: number } | null;
}

function fuzzyDate(d: RawMedia["startDate"]): string | null {
  if (!d?.year) return null;
  const mm = String(d.month ?? 1).padStart(2, "0");
  const dd = String(d.day ?? 1).padStart(2, "0");
  return `${d.year}-${mm}-${dd}`;
}

export function untilLabel(seconds: number) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  if (d > 0) return `${d}d ${h}h`;
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function toItem(m: RawMedia): MediaItem {
  return {
    kind: "anime",
    id: String(m.id),
    title: m.title.english || m.title.romaji || "Untitled",
    poster: m.coverImage.large,
    backdrop: m.bannerImage,
    date: fuzzyDate(m.startDate),
    score: m.averageScore != null ? m.averageScore / 10 : null,
    badge: m.nextAiringEpisode ? `Ep ${m.nextAiringEpisode.episode} in ${untilLabel(m.nextAiringEpisode.timeUntilAiring)}` : null,
  };
}

const PAGE_QUERY = `
query ($season: MediaSeason, $year: Int, $status: MediaStatus, $sort: [MediaSort], $search: String, $perPage: Int) {
  Page(perPage: $perPage) {
    media(type: ANIME, season: $season, seasonYear: $year, status: $status, sort: $sort, search: $search, isAdult: false) {
      ${CARD_FIELDS}
    }
  }
}`;

async function page(vars: Record<string, unknown>, revalidate?: number) {
  const d = await gql<{ Page: { media: RawMedia[] } }>(PAGE_QUERY, { perPage: 24, ...vars }, revalidate);
  return d.Page.media.map(toItem);
}

export const animeThisSeason = () => page({ ...seasonOf(), sort: ["POPULARITY_DESC"] });
export const animeNextSeason = () => page({ ...nextSeason(), sort: ["POPULARITY_DESC"] });
export const animeAiringNow = () => page({ status: "RELEASING", sort: ["TRENDING_DESC"] }, 60 * 30);
export const animeTopRated = () => page({ sort: ["SCORE_DESC"] }, 60 * 60 * 24);
export const animeUpcoming = () => page({ status: "NOT_YET_RELEASED", sort: ["POPULARITY_DESC"] });
export const searchAnime = (search: string) => page({ search, sort: ["SEARCH_MATCH"], perPage: 20 }, 60 * 30);

// ── Details ──
const DETAIL_QUERY = `
query ($id: Int) {
  Media(id: $id, type: ANIME) {
    ${CARD_FIELDS}
    idMal
    description(asHtml: false)
    genres
    duration
    season
    seasonYear
    endDate { year month day }
    studios(isMain: true) { nodes { name } }
    trailer { id site }
    externalLinks { site url type }
    characters(perPage: 12, sort: [ROLE, RELEVANCE]) { nodes { id name { full } image { medium } } }
    recommendations(perPage: 12, sort: [RATING_DESC]) { nodes { mediaRecommendation { ${CARD_FIELDS} } } }
    relations { edges { relationType(version: 2) node { type ${CARD_FIELDS} } } }
  }
}`;

// Seasons, movies and spin-offs, in the order people usually want them.
const RELATION_ORDER = ["PREQUEL", "SEQUEL", "PARENT", "SIDE_STORY", "SPIN_OFF", "ALTERNATIVE", "SUMMARY"] as const;
const RELATION_LABEL: Record<string, string> = {
  PREQUEL: "Prequel",
  SEQUEL: "Sequel",
  PARENT: "Main story",
  SIDE_STORY: "Side story",
  SPIN_OFF: "Spin-off",
  ALTERNATIVE: "Alternative",
  SUMMARY: "Recap",
};

export async function animeDetails(id: string) {
  const d = await gql<{
    Media: RawMedia & {
      description: string | null;
      genres: string[];
      duration: number | null;
      season: Season | null;
      seasonYear: number | null;
      studios: { nodes: { name: string }[] };
      trailer: { id: string; site: string } | null;
      externalLinks: { site: string; url: string; type: string }[];
      characters: { nodes: { id: number; name: { full: string }; image: { medium: string } }[] };
      recommendations: { nodes: { mediaRecommendation: RawMedia | null }[] };
      idMal: number | null;
      relations: { edges: { relationType: string; node: (RawMedia & { type: string }) | null }[] } | null;
    };
  }>(DETAIL_QUERY, { id: Number(id) }, 60 * 60);
  const m = d.Media;
  return {
    raw: m,
    item: toItem(m),
    poster: m.coverImage.extraLarge || m.coverImage.large,
    description: (m.description || "").replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").trim(),
    streaming: m.externalLinks.filter((l) => l.type === "STREAMING"),
    trailer: m.trailer?.site === "youtube" ? m.trailer.id : null,
    recommendations: m.recommendations.nodes.map((n) => n.mediaRecommendation).filter((x): x is RawMedia => !!x).map(toItem),
    idMal: m.idMal ?? null,
    related: (m.relations?.edges ?? [])
      .filter((e) => e.node && e.node.type === "ANIME" && (RELATION_ORDER as readonly string[]).includes(e.relationType))
      .sort((a, b) => RELATION_ORDER.indexOf(a.relationType as never) - RELATION_ORDER.indexOf(b.relationType as never) || (a.node!.startDate?.year ?? 0) - (b.node!.startDate?.year ?? 0))
      .map((e) => ({ ...toItem(e.node!), badge: RELATION_LABEL[e.relationType] ?? null })),
  };
}

/** Airing state for many anime at once: latest aired episode (null = unknown) and total. */
export async function animeAiringState(ids: string[]) {
  const out = new Map<string, { latest: number | null; total: number | null }>();
  const q = `query ($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids, type: ANIME) { id status episodes nextAiringEpisode { episode } } } }`;
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50).map(Number);
    const d = await gql<{ Page: { media: { id: number; status: string | null; episodes: number | null; nextAiringEpisode: { episode: number } | null }[] } }>(q, { ids: chunk }, 60 * 10);
    for (const m of d.Page.media) {
      const latest = m.nextAiringEpisode ? m.nextAiringEpisode.episode - 1 : m.status === "NOT_YET_RELEASED" ? 0 : m.status === "FINISHED" && m.episodes ? m.episodes : null;
      out.set(String(m.id), { latest, total: m.episodes });
    }
  }
  return out;
}

/** Look up AniList titles by MyAnimeList id (used by the MAL import). */
export async function animeByMalIds(malIds: number[]) {
  const out = new Map<number, { id: string; title: string; poster: string | null; date: string | null; episodes: number | null }>();
  const q = `query ($ids: [Int], $page: Int) { Page(page: $page, perPage: 50) { media(idMal_in: $ids, type: ANIME) { idMal ${CARD_FIELDS} } } }`;
  for (let i = 0; i < malIds.length; i += 50) {
    const chunk = malIds.slice(i, i + 50);
    const d = await gql<{ Page: { media: (RawMedia & { idMal: number | null })[] } }>(q, { ids: chunk, page: 1 }, 60 * 60);
    for (const m of d.Page.media) {
      if (!m.idMal) continue;
      const it = toItem(m);
      out.set(m.idMal, { id: it.id, title: it.title, poster: it.poster, date: it.date ?? null, episodes: m.episodes });
    }
  }
  return out;
}

/** Next airing episode for many anime at once (used by the calendar). */
export async function animeNextAiring(ids: string[]) {
  if (ids.length === 0) return new Map<string, { airingAt: number; episode: number } | null>();
  const q = `query ($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids, type: ANIME) { id status nextAiringEpisode { airingAt episode } startDate { year month day } } } }`;
  const out = new Map<string, { airingAt: number; episode: number } | null>();
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50).map(Number);
    const d = await gql<{ Page: { media: { id: number; nextAiringEpisode: { airingAt: number; episode: number } | null }[] } }>(q, { ids: chunk }, 60 * 30);
    for (const m of d.Page.media) out.set(String(m.id), m.nextAiringEpisode);
  }
  return out;
}

/** When an anime episode aired / airs (null if AniList has no schedule for it). */
export async function animeEpisodeAiring(id: string, ep: number) {
  try {
    const d = await gql<{ AiringSchedule: { airingAt: number; episode: number } | null }>(
      `query ($id: Int, $ep: Int) { AiringSchedule(mediaId: $id, episode: $ep) { airingAt episode } }`,
      { id: Number(id), ep },
      60 * 60 * 6,
    );
    return d.AiringSchedule?.airingAt ? new Date(d.AiringSchedule.airingAt * 1000).toISOString() : null;
  } catch {
    return null;
  }
}
