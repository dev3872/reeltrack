import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { getDb } from "./mongodb";
import { tmdb, img } from "./tmdb";
import { getEntry, upsertEntry } from "./watchlist";
import { SocialError } from "./social";
import type { MediaKind } from "./types";

// ───────────── Auto-track: personal API tokens + "I just watched this" events ─────────────
// Collections (all new; nothing existing is changed):
//   api_tokens         { _id: sha256(token), userId, createdAt, lastUsedAt }
//   autotrack_events   { _id, userId, key, source, site, raw, match, suggestion, action, prev, counted,
//                        watchedSec, durationSec, completed, undone, createdAt }
//   watch_counts       { _id: "<user>|<kind>|<id>|<season>|<episode>", userId, kind, mediaId, season, episode, count, lastAt }
//   autotrack_aliases  { _id: sha256(user|site|title), userId, site, title, match, updatedAt }
// One event per play session. Rewatches and partial sessions are kept as their own events, so the
// events double as watch history and the source of the time-watched stats. Every finished watch of an
// episode or movie adds 1 to its watch count.

interface TokenDoc {
  _id: string;
  userId: string;
  createdAt: Date;
  lastUsedAt: Date | null;
}

export interface Match {
  kind: MediaKind;
  mediaId: string;
  title: string;
  poster: string | null;
  totalEpisodes?: number | null;
}

interface PrevState {
  status: string;
  season: number | null;
  episode: number | null;
}

type Action = "advanced" | "completed" | "rewatch" | "partial" | "unmatched" | "pending";

interface EventDoc {
  _id: ObjectId;
  userId: string;
  key: string;
  source: string;
  /** Host name of the page, for sites the user added themselves (null on the built-in sites). */
  site: string | null;
  raw: { title: string; season: number | null; episode: number | null; episodeTitle: string | null };
  match: Match | null;
  /** Best guess when the title wasn't certain on a site the user added; nothing is applied until they confirm. */
  suggestion: Match | null;
  /**
   * advanced/completed changed the list; rewatch = finished again; partial = stopped early (time only);
   * unmatched = no title found; pending = waiting for the user to confirm or pick the title.
   */
  action: Action;
  prev: PrevState | null; // watchlist state before we touched it (null = no entry existed)
  /** The watch_counts row this event added 1 to, so undo and fixes can take it back. */
  counted: string | null;
  watchedSec: number;
  durationSec: number | null;
  completed: boolean;
  undone: boolean;
  createdAt: Date;
}

interface CountDoc {
  _id: string;
  userId: string;
  kind: MediaKind;
  mediaId: string;
  season: number | null;
  episode: number | null;
  count: number;
  lastAt: Date;
}

interface AliasDoc {
  _id: string;
  userId: string;
  site: string;
  title: string;
  match: Match;
  updatedAt: Date;
}

interface Slot {
  season: number | null;
  episode: number | null;
}

const SOURCES = ["netflix", "hotstar", "prime", "other"] as const;
const KINDS = ["movie", "tv", "anime"] as const;
const ANIME = "anime" as MediaKind;
const MOVIE = "movie" as MediaKind;
const TV = "tv" as MediaKind;

declare global {
  // eslint-disable-next-line no-var
  var _autotrackIndexes: Promise<void> | undefined;
}

async function cols() {
  const db = await getDb();
  const tokens = db.collection<TokenDoc>("api_tokens");
  const events = db.collection<EventDoc>("autotrack_events");
  const counts = db.collection<CountDoc>("watch_counts");
  const aliases = db.collection<AliasDoc>("autotrack_aliases");
  if (!global._autotrackIndexes) {
    global._autotrackIndexes = (async () => {
      await tokens.createIndex({ userId: 1 });
      await events.createIndex({ userId: 1, key: 1 }, { unique: true });
      await events.createIndex({ userId: 1, createdAt: -1 });
      await counts.createIndex({ userId: 1, kind: 1, mediaId: 1 });
    })().catch((e) => {
      global._autotrackIndexes = undefined;
      throw e;
    });
  }
  await global._autotrackIndexes;
  return { tokens, events, counts, aliases };
}

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

// ───────────── tokens ─────────────

/** Creates a fresh token for the user and revokes any older one. The plain token is returned once. */
export async function createToken(userId: string): Promise<string> {
  const { tokens } = await cols();
  const token = "rt_" + randomBytes(32).toString("base64url");
  await tokens.deleteMany({ userId });
  await tokens.insertOne({ _id: hash(token), userId, createdAt: new Date(), lastUsedAt: null });
  return token;
}

export async function revokeTokens(userId: string): Promise<void> {
  const { tokens } = await cols();
  await tokens.deleteMany({ userId });
}

export async function tokenInfo(userId: string): Promise<{ createdAt: string; lastUsedAt: string | null } | null> {
  const { tokens } = await cols();
  const t = await tokens.findOne({ userId });
  return t ? { createdAt: t.createdAt.toISOString(), lastUsedAt: t.lastUsedAt?.toISOString() ?? null } : null;
}

/** Reads `Authorization: Bearer rt_…` and returns the owner's user id, or throws 401. */
export async function userFromBearer(req: Request): Promise<string> {
  const m = /^Bearer\s+(rt_[A-Za-z0-9_-]{20,})$/.exec(req.headers.get("authorization") ?? "");
  if (!m) throw new SocialError("Missing or malformed token", 401);
  const { tokens } = await cols();
  const t = await tokens.findOneAndUpdate({ _id: hash(m[1]) }, { $set: { lastUsedAt: new Date() } });
  if (!t) throw new SocialError("Token not recognised. Create a new one on your ReelTrack account page.", 401);
  return t.userId;
}

// ───────────── matching ─────────────

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

interface TmdbSearchItem {
  id: number;
  media_type?: "movie" | "tv" | "person";
  title?: string;
  name?: string;
  original_name?: string;
  original_title?: string;
  poster_path?: string | null;
  popularity?: number;
  genre_ids?: number[];
  origin_country?: string[];
  original_language?: string;
  release_date?: string;
  first_air_date?: string;
}

const ANIMATION = 16;
const DAY = 60 * 60 * 24;

function titleScore(query: string, candidate: string | undefined) {
  if (!candidate) return 0;
  const q = norm(query);
  const c = norm(candidate);
  if (q === c) return 3;
  if (c.startsWith(q) || q.startsWith(c)) return 2;
  if (c.includes(q) || q.includes(c)) return 1;
  return 0;
}

interface AniListMedia {
  id: number;
  episodes: number | null;
  title: { romaji?: string; english?: string };
  coverImage?: { large?: string };
  startDate?: { year?: number | null };
}

async function anilist<T>(query: string, variables: Record<string, unknown>): Promise<T | null> {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    next: { revalidate: DAY },
  });
  const json = (await res.json().catch(() => null)) as { data?: T } | null;
  return json?.data ?? null;
}

const MEDIA_FIELDS = "id episodes title{romaji english} coverImage{large} startDate{year}";
const fromAniList = (m: AniListMedia, fallback: string): Match => ({
  kind: ANIME,
  mediaId: String(m.id),
  title: m.title.english || m.title.romaji || fallback,
  poster: m.coverImage?.large ?? null,
  totalEpisodes: m.episodes ?? null,
});

async function anilistSearch(query: string): Promise<Match | null> {
  const d = await anilist<{ Media?: AniListMedia }>(
    `query($q:String){Media(search:$q,type:ANIME,sort:SEARCH_MATCH){${MEDIA_FIELDS}}}`,
    { q: query },
  );
  return d?.Media ? fromAniList(d.Media, query) : null;
}

const isJapaneseAnimation = (r: TmdbSearchItem) =>
  r.media_type === "tv" &&
  (r.genre_ids ?? []).includes(ANIMATION) &&
  ((r.origin_country ?? []).includes("JP") || r.original_language === "ja");

/**
 * Finds the ReelTrack title for what the site says is playing.
 * TV and movies resolve to TMDB ids; Japanese animation resolves to an AniList id (ReelTrack's anime ids).
 * `sure` is true only for an exact name with no near rival; on sites the user added, anything less waits
 * for them to confirm. TMDB and AniList answers are cached by Next, so repeat episodes cost no external calls.
 */
export async function findTitle(
  title: string,
  isEpisode: boolean,
  season: number | null,
): Promise<{ match: Match; sure: boolean } | null> {
  const q = title.trim();
  if (!q) return null;
  const data = await tmdb<{ results: TmdbSearchItem[] }>("/search/multi", { query: q, include_adult: "false" }, DAY);
  const wanted = isEpisode ? "tv" : null;
  const candidates = data.results
    .filter((r) => r.media_type === "movie" || r.media_type === "tv")
    .filter((r) => !wanted || r.media_type === wanted)
    .map((r) => {
      const t = Math.max(titleScore(q, r.title ?? r.name), titleScore(q, r.original_title ?? r.original_name));
      return { r, t, score: t * 1000 + Math.min(999, Math.round(r.popularity ?? 0)) };
    })
    .filter((x) => x.t >= 1) // at least a partial title match
    .sort((a, b) => b.score - a.score);
  const top = candidates[0];
  if (!top) return null;
  const best = top.r;
  // Exact name, and no other exact hit of the same kind that is nearly as popular (remakes, same-name shows).
  const rival = candidates.find((c) => c !== top && c.t === 3 && c.r.media_type === best.media_type);
  const sure = top.t === 3 && (!rival || (rival.r.popularity ?? 0) * 3 < (best.popularity ?? 0));

  if (isJapaneseAnimation(best)) {
    // AniList keeps each season as its own entry, so try "<title> Season N" first.
    const name = best.name ?? q;
    const tries = season && season > 1 ? [`${name} Season ${season}`, `${best.original_name ?? name} ${season}`, name] : [name];
    for (const t of tries) {
      const a = await anilistSearch(t).catch(() => null);
      if (a) return { match: a, sure };
    }
  }

  return {
    match: {
      kind: best.media_type === "movie" ? MOVIE : TV,
      mediaId: String(best.id),
      title: (best.title ?? best.name ?? q) as string,
      poster: img(best.poster_path ?? null),
    },
    sure,
  };
}

/** The best match, sure or not. */
export async function matchTitle(title: string, isEpisode: boolean, season: number | null): Promise<Match | null> {
  return (await findTitle(title, isEpisode, season))?.match ?? null;
}

export interface SearchHit extends Match {
  year: number | null;
}

/** Up to 10 candidates for the "pick the right title" list in the extension. Cached for a day. */
export async function searchTitles(q: string, isEpisode: boolean): Promise<SearchHit[]> {
  const query = q.trim().slice(0, 200);
  if (!query) return [];
  const data = await tmdb<{ results: TmdbSearchItem[] }>("/search/multi", { query, include_adult: "false" }, DAY);
  const hits: SearchHit[] = data.results
    .filter((r) => r.media_type === "movie" || r.media_type === "tv")
    .filter((r) => !isEpisode || r.media_type === "tv")
    .slice(0, 8)
    .map((r) => ({
      kind: r.media_type === "movie" ? MOVIE : TV,
      mediaId: String(r.id),
      title: (r.title ?? r.name ?? query) as string,
      poster: img(r.poster_path ?? null),
      year: Number((r.release_date ?? r.first_air_date ?? "").slice(0, 4)) || null,
    }));
  // Anime lives under AniList ids in ReelTrack, so offer AniList's entries first when a hit looks like anime.
  if (data.results.some(isJapaneseAnimation)) {
    const d = await anilist<{ Page?: { media?: AniListMedia[] } }>(
      `query($q:String){Page(perPage:5){media(search:$q,type:ANIME,sort:SEARCH_MATCH){${MEDIA_FIELDS}}}}`,
      { q: query },
    ).catch(() => null);
    const anime = (d?.Page?.media ?? []).map((m) => ({ ...fromAniList(m, query), year: m.startDate?.year ?? null }));
    hits.unshift(...anime);
  }
  return hits.slice(0, 10);
}

/** Resolves a title the user picked (kind + id) to its name and poster. */
export async function lookupTitle(kind: MediaKind, mediaId: string): Promise<Match> {
  if (!/^\d{1,10}$/.test(mediaId)) throw new SocialError("Bad title id");
  if (kind === ANIME) {
    const d = await anilist<{ Media?: AniListMedia }>(`query($id:Int){Media(id:$id,type:ANIME){${MEDIA_FIELDS}}}`, {
      id: Number(mediaId),
    });
    if (!d?.Media) throw new SocialError("Anime not found", 404);
    return fromAniList(d.Media, mediaId);
  }
  if (kind === MOVIE) {
    const m = await tmdb<{ id: number; title: string; poster_path: string | null }>(`/movie/${mediaId}`, {}, DAY);
    return { kind, mediaId, title: m.title, poster: img(m.poster_path) };
  }
  if (kind === TV) {
    const t = await tmdb<{ id: number; name: string; poster_path: string | null }>(`/tv/${mediaId}`, {}, DAY);
    return { kind, mediaId, title: t.name, poster: img(t.poster_path) };
  }
  throw new SocialError("Bad kind");
}

const aliasId = (userId: string, site: string, title: string) => hash(`${userId}|${site}|${norm(title)}`);

// ───────────── recording ─────────────

export interface Pick {
  kind: MediaKind;
  mediaId: string;
}

export interface WatchedInput {
  source: string;
  /** Host name for sites the user added; null on the built-in sites. */
  site: string | null;
  title: string;
  season: number | null;
  episode: number | null;
  episodeTitle: string | null;
  /** Client-side id of this play session, so a retried send never counts twice. A rewatch gets a new id. */
  key: string;
  /** Seconds actually played in this session (paused time excluded). */
  watchedSec: number;
  durationSec: number | null;
  /** True once the extension judged the episode/movie finished. False = stopped early; counts time only. */
  completed: boolean;
  /** The title the user picked in the extension, when they picked one. Skips the search. */
  pick: Pick | null;
}

const intOrNull = (v: unknown, max: number) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
};
const strOr = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isKind = (k: string): k is MediaKind => (KINDS as readonly string[]).includes(k);

export function parsePick(v: unknown): Pick | null {
  if (!v || typeof v !== "object") return null;
  const p = v as Record<string, unknown>;
  const kind = String(p.kind);
  const mediaId = String(p.mediaId ?? "");
  if (!isKind(kind) || !/^\d{1,10}$/.test(mediaId)) return null;
  return { kind, mediaId };
}

export function parseWatched(body: Record<string, unknown>): WatchedInput {
  const title = strOr(body.title, 200);
  if (!title) throw new SocialError("title is required");
  const source = (SOURCES as readonly string[]).includes(String(body.source)) ? String(body.source) : "other";
  const site = strOr(body.site, 100).toLowerCase();
  const key = strOr(body.key, 300);
  if (!key) throw new SocialError("key is required");
  return {
    source,
    site: source === "other" && /^[a-z0-9.-]+$/.test(site) ? site : null,
    title,
    season: intOrNull(body.season, 200),
    episode: intOrNull(body.episode, 5000),
    episodeTitle: strOr(body.episodeTitle, 200) || null,
    key,
    watchedSec: intOrNull(body.watchedSec, 60 * 60 * 12) ?? 0,
    durationSec: intOrNull(body.durationSec, 60 * 60 * 12),
    completed: body.completed === true,
    pick: parsePick(body.pick),
  };
}

export interface RecordResult {
  eventId: string;
  action: Action;
  match: Match | null;
  suggestion: Match | null;
  season: number | null;
  episode: number | null;
  /** How many times this episode (or movie) has now been watched in full, or null when nothing was counted. */
  count: number | null;
}

/** Where a finished watch is counted: TV per season+episode, anime per absolute episode, movies once per title. */
function countSlot(kind: MediaKind, w: Slot): Slot {
  if (kind === MOVIE || w.episode == null) return { season: null, episode: null };
  if (kind === ANIME) return { season: null, episode: w.episode };
  return { season: w.season ?? 1, episode: w.episode };
}

const countId = (userId: string, kind: MediaKind, mediaId: string, s: Slot) =>
  `${userId}|${kind}|${mediaId}|${s.season ?? ""}|${s.episode ?? ""}`;

/**
 * Adds 1 to the watch count. When this is the first tracked watch but the list already showed the
 * episode as watched (a rewatch), that earlier watch counts too, so the count starts at 2. The user
 * can set the true number (e.g. 3 for an episode seen twice before) in the extension or the app.
 */
async function bumpCount(userId: string, m: Match, w: Slot, rewatch: boolean) {
  const { counts } = await cols();
  const slot = countSlot(m.kind, w);
  const _id = countId(userId, m.kind, m.mediaId, slot);
  const now = new Date();
  const inc = () => counts.findOneAndUpdate({ _id }, { $inc: { count: 1 }, $set: { lastAt: now } }, { returnDocument: "after" });
  const hit = await inc();
  if (hit) return { id: _id, count: hit.count };
  const start = rewatch ? 2 : 1;
  try {
    await counts.insertOne({ _id, userId, kind: m.kind, mediaId: m.mediaId, ...slot, count: start, lastAt: now });
    return { id: _id, count: start };
  } catch (e) {
    ignoreDup(e); // a parallel request created it first
    const again = await inc();
    return { id: _id, count: again?.count ?? start };
  }
}

async function dropCount(id: string | null) {
  if (!id) return;
  const { counts } = await cols();
  const d = await counts.findOneAndUpdate({ _id: id }, { $inc: { count: -1 } }, { returnDocument: "after" });
  if (d && d.count <= 0) await counts.deleteOne({ _id: id });
}

/** Moves the list forward when this is the furthest point watched. Never moves it back. */
async function applyToList(userId: string, match: Match, w: Slot & { completed: boolean }) {
  const existing = await getEntry(userId, match.kind, match.mediaId);
  const prev: PrevState | null = existing
    ? { status: existing.status, season: existing.season ?? null, episode: existing.episode ?? null }
    : null;
  const isEpisode = w.episode != null;

  let action: Action;
  if (!w.completed) {
    action = "partial"; // time only; the list moves when an episode is finished
  } else if (match.kind === MOVIE || !isEpisode) {
    if (existing?.status === "completed") action = "rewatch";
    else {
      await upsertEntry(userId, match.kind, match.mediaId, { status: "completed", title: match.title, poster: match.poster });
      action = "completed";
    }
  } else {
    // Anime episodes count across the whole AniList entry; TV episodes count within a season.
    const season = match.kind === TV ? (w.season ?? 1) : null;
    const episode = w.episode as number;
    const behind =
      !existing ||
      (existing.status !== "completed" &&
        (match.kind === ANIME
          ? (existing.episode ?? 0) < episode
          : (existing.season ?? 1) < (season ?? 1) ||
            ((existing.season ?? 1) === (season ?? 1) && (existing.episode ?? 0) < episode)));
    if (!behind) action = "rewatch"; // already past this episode on the list: keep the list, count the watch
    else {
      const finished = match.totalEpisodes != null && match.kind === ANIME && episode >= match.totalEpisodes;
      await upsertEntry(userId, match.kind, match.mediaId, {
        status: finished ? "completed" : "watching",
        title: match.title,
        poster: match.poster,
        ...(season != null ? { season } : {}),
        episode,
        ...(match.totalEpisodes != null ? { totalEpisodes: match.totalEpisodes } : {}),
      });
      action = finished ? "completed" : "advanced";
    }
  }
  return { action, prev };
}

/** Applies the list change and the watch count for one session whose title is known. */
async function apply(userId: string, match: Match, w: Slot & { completed: boolean }) {
  const { action, prev } = await applyToList(userId, match, w);
  let counted: string | null = null;
  let count: number | null = null;
  if (w.completed) {
    const c = await bumpCount(userId, match, w, action === "rewatch");
    counted = c.id;
    count = c.count;
  }
  return { action, prev, counted, count };
}

/** Takes back what an event did to the list and the watch count. */
async function revert(userId: string, ev: EventDoc) {
  await dropCount(ev.counted ?? null);
  if (!ev.match || (ev.action !== "advanced" && ev.action !== "completed")) return;
  const { kind, mediaId, title, poster } = ev.match;
  if (ev.prev) {
    await upsertEntry(userId, kind, mediaId, {
      status: ev.prev.status,
      title,
      poster,
      season: ev.prev.season,
      episode: ev.prev.episode,
    });
  } else {
    const db = await getDb();
    await db.collection("watchlist").deleteOne({ userId, kind, mediaId });
  }
}

/** Applies one play session. Idempotent per (user, key). */
export async function recordWatched(userId: string, w: WatchedInput): Promise<RecordResult> {
  const { events, aliases } = await cols();

  const seen = await events.findOne({ userId, key: w.key });
  if (seen) {
    return {
      eventId: String(seen._id),
      action: seen.action,
      match: seen.match,
      suggestion: seen.suggestion ?? null,
      season: w.season,
      episode: w.episode,
      count: null,
    };
  }

  // Which title is this? The user's pick wins, then a title they confirmed before for this name on this
  // site, then a search.
  const siteKey = w.site ?? w.source;
  let match: Match | null = null;
  let sure = false;
  if (w.pick) {
    match = await lookupTitle(w.pick.kind, w.pick.mediaId);
    sure = true;
  } else {
    const alias = await aliases.findOne({ _id: aliasId(userId, siteKey, w.title) });
    if (alias) {
      match = alias.match;
      sure = true;
    } else {
      const found = await findTitle(w.title, w.episode != null, w.season).catch(() => null);
      match = found?.match ?? null;
      sure = found?.sure ?? false;
    }
  }

  const _id = new ObjectId();
  const base = {
    _id,
    userId,
    key: w.key,
    source: w.source,
    site: w.site,
    raw: { title: w.title, season: w.season, episode: w.episode, episodeTitle: w.episodeTitle },
    watchedSec: w.watchedSec,
    durationSec: w.durationSec,
    completed: w.completed,
    undone: false,
    createdAt: new Date(),
  };
  const out = (action: Action, m: Match | null, suggestion: Match | null, count: number | null): RecordResult => ({
    eventId: String(_id),
    action,
    match: m,
    suggestion,
    season: w.season,
    episode: w.episode,
    count,
  });

  if (!match) {
    await events.insertOne({ ...base, match: null, suggestion: null, action: "unmatched", prev: null, counted: null }).catch(ignoreDup);
    return out("unmatched", null, null, null);
  }

  // On a site the user added, an uncertain guess waits for their confirm instead of touching the list.
  if (w.site && !sure) {
    await events.insertOne({ ...base, match: null, suggestion: match, action: "pending", prev: null, counted: null }).catch(ignoreDup);
    return out("pending", null, match, null);
  }

  const r = await apply(userId, match, w);
  await events.insertOne({ ...base, match, suggestion: null, action: r.action, prev: r.prev, counted: r.counted }).catch(ignoreDup);
  return out(r.action, match, null, r.count);
}

/**
 * Confirms or corrects the title of one event: takes back whatever it did under the old title, applies
 * it under the new one, and (by default) remembers the choice for that name on that site.
 */
export async function fixEvent(userId: string, eventId: string, pick: Pick, remember = true): Promise<RecordResult> {
  if (!ObjectId.isValid(eventId)) throw new SocialError("Not found", 404);
  const { events, aliases } = await cols();
  const ev = await events.findOne({ _id: new ObjectId(eventId), userId });
  if (!ev) throw new SocialError("Not found", 404);
  if (ev.undone) throw new SocialError("This one was undone. Play it again to log it.", 409);

  const match = await lookupTitle(pick.kind, pick.mediaId);
  await revert(userId, ev);
  const r = await apply(userId, match, { season: ev.raw.season, episode: ev.raw.episode, completed: ev.completed });
  await events.updateOne({ _id: ev._id }, { $set: { match, suggestion: null, action: r.action, prev: r.prev, counted: r.counted } });
  if (remember) {
    const site = ev.site ?? ev.source;
    await aliases.updateOne(
      { _id: aliasId(userId, site, ev.raw.title) },
      { $set: { userId, site, title: ev.raw.title, match, updatedAt: new Date() } },
      { upsert: true },
    );
  }
  return { eventId: String(ev._id), action: r.action, match, suggestion: null, season: ev.raw.season, episode: ev.raw.episode, count: r.count };
}

/** Puts the list entry and the watch count back the way they were before an auto-tracked event. */
export async function undoEvent(userId: string, eventId: string): Promise<void> {
  if (!ObjectId.isValid(eventId)) throw new SocialError("Not found", 404);
  const { events } = await cols();
  const ev = await events.findOne({ _id: new ObjectId(eventId), userId });
  if (!ev) throw new SocialError("Not found", 404);
  if (ev.undone) return;
  await revert(userId, ev);
  await events.updateOne({ _id: ev._id }, { $set: { undone: true, counted: null } });
}

export async function recentEvents(userId: string, limit = 20) {
  const { events } = await cols();
  const docs = await events.find({ userId }).sort({ createdAt: -1 }).limit(limit).toArray();
  return docs.map((d) => ({
    id: String(d._id),
    source: d.source,
    site: d.site ?? null,
    raw: d.raw,
    match: d.match,
    suggestion: d.suggestion ?? null,
    action: d.action,
    watchedSec: d.watchedSec ?? 0,
    completed: d.completed ?? false,
    undone: d.undone,
    createdAt: d.createdAt.toISOString(),
  }));
}

// ───────────── watch counts ─────────────

export interface CountRow {
  season: number | null;
  episode: number | null;
  count: number;
  lastAt: string;
}

export function parseTitleRef(kind: unknown, mediaId: unknown): Pick {
  const p = parsePick({ kind, mediaId });
  if (!p) throw new SocialError("kind and mediaId are required");
  return p;
}

/** Watch counts for one title, in episode order. */
export async function listCounts(userId: string, kind: MediaKind, mediaId: string): Promise<CountRow[]> {
  const { counts } = await cols();
  const docs = await counts.find({ userId, kind, mediaId }).toArray();
  return docs
    .map((d) => ({ season: d.season, episode: d.episode, count: d.count, lastAt: d.lastAt.toISOString() }))
    .sort((a, b) => (a.season ?? 0) - (b.season ?? 0) || (a.episode ?? 0) - (b.episode ?? 0));
}

/** Sets the watch count for one episode or movie by hand (e.g. times watched before auto-tracking). 0 clears it. */
export async function setCount(userId: string, body: Record<string, unknown>): Promise<CountRow | null> {
  const { kind, mediaId } = parseTitleRef(body.kind, body.mediaId);
  const count = intOrNull(body.count, 10000);
  if (count == null) throw new SocialError("count must be a whole number from 0");
  const slot = countSlot(kind, { season: intOrNull(body.season, 200), episode: intOrNull(body.episode, 5000) });
  const { counts } = await cols();
  const _id = countId(userId, kind, mediaId, slot);
  if (count === 0) {
    await counts.deleteOne({ _id });
    return null;
  }
  const lastAt = new Date();
  await counts.updateOne(
    { _id },
    { $set: { count, lastAt }, $setOnInsert: { userId, kind, mediaId, season: slot.season, episode: slot.episode } },
    { upsert: true },
  );
  return { ...slot, count, lastAt: lastAt.toISOString() };
}

// ───────────── stats ─────────────

export interface WatchStats {
  days: number;
  totalSec: number;
  finished: number;
  rewatches: number;
  byDay: { day: string; sec: number }[];
  byTitle: { kind: string | null; mediaId: string | null; title: string; poster: string | null; sec: number; finished: number; rewatches: number; last: string }[];
}

/** Time watched over the last `days` days, per day (in `tz`) and per title. One aggregate query. */
export async function watchStats(userId: string, days = 30, tz = "Asia/Kolkata"): Promise<WatchStats> {
  const { events } = await cols();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [r] = await events
    .aggregate<{
      totals: { sec: number; finished: number; rewatches: number }[];
      byDay: { _id: string; sec: number }[];
      byTitle: { _id: { k: string | null; m: string | null; t: string }; title: string; poster: string | null; sec: number; finished: number; rewatches: number; last: Date }[];
    }>([
      { $match: { userId, createdAt: { $gte: since }, undone: false } },
      {
        $facet: {
          totals: [
            {
              $group: {
                _id: null,
                sec: { $sum: "$watchedSec" },
                finished: { $sum: { $cond: ["$completed", 1, 0] } },
                rewatches: { $sum: { $cond: [{ $eq: ["$action", "rewatch"] }, 1, 0] } },
              },
            },
          ],
          byDay: [
            { $group: { _id: { $dateToString: { date: "$createdAt", format: "%Y-%m-%d", timezone: tz } }, sec: { $sum: "$watchedSec" } } },
            { $sort: { _id: 1 } },
          ],
          byTitle: [
            {
              $group: {
                _id: { k: "$match.kind", m: "$match.mediaId", t: { $ifNull: ["$match.title", "$raw.title"] } },
                title: { $first: { $ifNull: ["$match.title", "$raw.title"] } },
                poster: { $first: "$match.poster" },
                sec: { $sum: "$watchedSec" },
                finished: { $sum: { $cond: ["$completed", 1, 0] } },
                rewatches: { $sum: { $cond: [{ $eq: ["$action", "rewatch"] }, 1, 0] } },
                last: { $max: "$createdAt" },
              },
            },
            { $sort: { sec: -1 } },
            { $limit: 20 },
          ],
        },
      },
    ])
    .toArray();
  const t = r?.totals[0];
  return {
    days,
    totalSec: t?.sec ?? 0,
    finished: t?.finished ?? 0,
    rewatches: t?.rewatches ?? 0,
    byDay: (r?.byDay ?? []).map((d) => ({ day: d._id, sec: d.sec })),
    byTitle: (r?.byTitle ?? []).map((x) => ({
      kind: x._id.k ?? null,
      mediaId: x._id.m ?? null,
      title: x.title,
      poster: x.poster ?? null,
      sec: x.sec,
      finished: x.finished,
      rewatches: x.rewatches,
      last: x.last.toISOString(),
    })),
  };
}

function ignoreDup(e: unknown) {
  if ((e as { code?: number })?.code !== 11000) throw e;
}
