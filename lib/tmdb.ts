import "server-only";
import type { MediaItem } from "./types";

const API = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p";

export const REGION = (process.env.DEFAULT_REGION || "IN").toUpperCase();

export function img(path: string | null | undefined, size: "w185" | "w342" | "w500" | "w780" | "w1280" | "original" = "w342") {
  return path ? `${IMG}/${size}${path}` : null;
}

export class TmdbError extends Error {}

/** GET a TMDB v3 endpoint. Cached by Next for `revalidate` seconds. */
export async function tmdb<T>(path: string, params: Record<string, string | number | undefined> = {}, revalidate = 60 * 60 * 6): Promise<T> {
  const token = process.env.TMDB_READ_TOKEN;
  const key = process.env.TMDB_API_KEY;
  if (!token && !key) throw new TmdbError("TMDB key missing: set TMDB_READ_TOKEN or TMDB_API_KEY in .env.local");

  const url = new URL(API + path);
  for (const [k, v] of Object.entries({ language: "en-US", ...params })) {
    if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  }
  if (!token && key) url.searchParams.set("api_key", key);

  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}`, accept: "application/json" } : { accept: "application/json" },
    next: { revalidate },
  });
  if (!res.ok) throw new TmdbError(`TMDB ${res.status} on ${path}`);
  return res.json() as Promise<T>;
}

// ── Raw shapes (only the fields we use) ──
interface RawListItem {
  id: number;
  media_type?: "movie" | "tv" | "person";
  title?: string;
  name?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  first_air_date?: string;
  overview?: string;
  vote_average?: number;
  genre_ids?: number[];
  original_language?: string;
}
interface Paged<T> { results: T[]; total_pages: number; page: number }

const ANIMATION = 16;
// News, Reality, Soap and Talk shows crowd out the series people actually track.
const NOISE_TV_GENRES = [10763, 10764, 10766, 10767];
const WITHOUT_NOISE = NOISE_TV_GENRES.join(",");

export function toItem(r: RawListItem, forced?: "movie" | "tv"): MediaItem | null {
  const kind = forced ?? (r.media_type === "movie" || r.media_type === "tv" ? r.media_type : null);
  if (!kind) return null;
  return {
    kind,
    id: String(r.id),
    title: (kind === "movie" ? r.title : r.name) || r.title || r.name || "Untitled",
    poster: img(r.poster_path),
    backdrop: img(r.backdrop_path, "w780"),
    date: (kind === "movie" ? r.release_date : r.first_air_date) || null,
    overview: r.overview || null,
    score: r.vote_average ? Math.round(r.vote_average * 10) / 10 : null,
  };
}

function list(results: RawListItem[], forced?: "movie" | "tv", opts: { skipJapaneseAnimation?: boolean } = {}) {
  return results
    // Japanese animation is covered by AniList; avoid duplicates in TV rails.
    .filter((r) => !(opts.skipJapaneseAnimation && r.original_language === "ja" && r.genre_ids?.includes(ANIMATION)))
    .filter((r) => !((forced ?? r.media_type) === "tv" && r.genre_ids?.some((g) => NOISE_TV_GENRES.includes(g))))
    .map((r) => toItem(r, forced))
    .filter((x): x is MediaItem => !!x);
}

const today = () => new Date().toISOString().slice(0, 10);

export async function trending(window: "day" | "week" = "week") {
  const d = await tmdb<Paged<RawListItem>>(`/trending/all/${window}`, {}, 60 * 60 * 3);
  return list(d.results);
}

export async function nowPlaying() {
  const d = await tmdb<Paged<RawListItem>>("/movie/now_playing", { region: REGION });
  return list(d.results, "movie");
}

/** Upcoming theatrical releases in REGION, strictly after today, soonest first. */
export async function upcomingMovies() {
  const d = await tmdb<Paged<RawListItem>>("/discover/movie", {
    region: REGION,
    "release_date.gte": today(),
    with_release_type: "2|3",
    sort_by: "popularity.desc",
  });
  return list(d.results, "movie").sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
}

export async function onTheAir() {
  const start = today();
  const end = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  const d = await tmdb<Paged<RawListItem>>("/discover/tv", {
    "air_date.gte": start,
    "air_date.lte": end,
    without_genres: WITHOUT_NOISE,
    sort_by: "popularity.desc",
    "vote_count.gte": 50,
  });
  return list(d.results, "tv", { skipJapaneseAnimation: true });
}

export async function upcomingTv() {
  const d = await tmdb<Paged<RawListItem>>("/discover/tv", {
    "first_air_date.gte": today(),
    without_genres: WITHOUT_NOISE,
    sort_by: "popularity.desc",
  });
  return list(d.results, "tv", { skipJapaneseAnimation: true });
}

export async function topRated(kind: "movie" | "tv") {
  const d = await tmdb<Paged<RawListItem>>(`/${kind}/top_rated`, {}, 60 * 60 * 24);
  return list(d.results, kind, { skipJapaneseAnimation: kind === "tv" });
}

export async function popular(kind: "movie" | "tv") {
  const d = await tmdb<Paged<RawListItem>>(`/${kind}/popular`, { region: kind === "movie" ? REGION : undefined });
  return list(d.results, kind, { skipJapaneseAnimation: kind === "tv" });
}

export async function searchMulti(query: string) {
  const d = await tmdb<Paged<RawListItem>>("/search/multi", { query, include_adult: "false" }, 60 * 30);
  return list(d.results);
}

// ── Details ──
export interface ProviderSet {
  link?: string;
  flatrate?: { provider_name: string; logo_path: string }[];
  rent?: { provider_name: string; logo_path: string }[];
  buy?: { provider_name: string; logo_path: string }[];
}

export interface TmdbDetails {
  id: number;
  title?: string;
  name?: string;
  tagline?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  first_air_date?: string;
  last_air_date?: string;
  runtime?: number;
  episode_run_time?: number[];
  status: string;
  vote_average: number;
  genres: { id: number; name: string }[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  seasons?: { season_number: number; episode_count: number; name: string; air_date: string | null }[];
  next_episode_to_air?: { air_date: string; season_number: number; episode_number: number; name: string } | null;
  last_episode_to_air?: { air_date: string; season_number: number; episode_number: number; name: string } | null;
  networks?: { name: string }[];
  videos?: { results: { key: string; site: string; type: string; official: boolean; name: string }[] };
  credits?: { cast: { id: number; name: string; character: string; profile_path: string | null }[] };
  recommendations?: Paged<RawListItem>;
  "watch/providers"?: { results: Record<string, ProviderSet> };
  release_dates?: { results: { iso_3166_1: string; release_dates: { release_date: string; type: number }[] }[] };
}

export async function details(kind: "movie" | "tv", id: string) {
  const extra = kind === "movie" ? "videos,credits,recommendations,watch/providers,release_dates" : "videos,credits,recommendations,watch/providers";
  const d = await tmdb<TmdbDetails>(`/${kind}/${encodeURIComponent(id)}`, { append_to_response: extra });
  return {
    raw: d,
    title: (kind === "movie" ? d.title : d.name) || "Untitled",
    poster: img(d.poster_path, "w500"),
    backdrop: img(d.backdrop_path, "w1280"),
    date: (kind === "movie" ? regionalRelease(d) ?? d.release_date : d.first_air_date) || null,
    trailer: pickTrailer(d.videos?.results ?? []),
    providers: d["watch/providers"]?.results?.[REGION] ?? null,
    recommendations: list(d.recommendations?.results ?? [], kind).slice(0, 18),
    cast: (d.credits?.cast ?? []).slice(0, 15).map((c) => ({ ...c, photo: img(c.profile_path, "w185") })),
  };
}

/** Theatrical release date in REGION if TMDB has one (e.g. Indian release differs from US). */
function regionalRelease(d: TmdbDetails): string | null {
  const r = d.release_dates?.results.find((x) => x.iso_3166_1 === REGION);
  const theatrical = r?.release_dates.filter((x) => x.type === 3 || x.type === 2).sort((a, b) => a.release_date.localeCompare(b.release_date))[0];
  return theatrical ? theatrical.release_date.slice(0, 10) : null;
}

function pickTrailer(v: NonNullable<TmdbDetails["videos"]>["results"]) {
  const yt = v.filter((x) => x.site === "YouTube");
  return (
    yt.find((x) => x.type === "Trailer" && x.official) ?? yt.find((x) => x.type === "Trailer") ?? yt.find((x) => x.type === "Teaser") ?? null
  );
}

/** Lightweight lookup used by the calendar (no append_to_response, cached longer). */
export async function nextUp(kind: "movie" | "tv", id: string) {
  const d = await tmdb<TmdbDetails>(`/${kind}/${encodeURIComponent(id)}`, kind === "movie" ? { append_to_response: "release_dates" } : {}, 60 * 60 * 6);
  if (kind === "movie") {
    return { date: regionalRelease(d) ?? d.release_date ?? null, label: "Release", status: d.status };
  }
  const n = d.next_episode_to_air;
  return n
    ? { date: n.air_date, label: `S${n.season_number} E${n.episode_number}${n.name ? ` · ${n.name}` : ""}`, status: d.status }
    : { date: null, label: null, status: d.status };
}

// ── Episodes ──
export interface TmdbEpisode {
  id: number;
  name: string;
  overview: string;
  air_date: string | null;
  still_path: string | null;
  episode_number: number;
  season_number: number;
  runtime: number | null;
  vote_average: number;
}

export async function season(id: string, s: number) {
  const d = await tmdb<{ name: string; season_number: number; episodes: TmdbEpisode[] }>(`/tv/${encodeURIComponent(id)}/season/${s}`, {}, 60 * 60 * 6);
  return d;
}

export async function episode(id: string, s: number, e: number) {
  return tmdb<TmdbEpisode>(`/tv/${encodeURIComponent(id)}/season/${s}/episode/${e}`, {}, 60 * 60 * 6);
}

/** "s2e5" ⇄ { season: 2, episode: 5 } */
export function parseEpisodeSlug(slug: string) {
  const m = /^s(\d{1,3})e(\d{1,4})$/i.exec(slug);
  return m ? { season: Number(m[1]), episode: Number(m[2]) } : null;
}
export const episodeSlug = (s: number, e: number) => `s${s}e${e}`;
