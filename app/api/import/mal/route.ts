import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth0";
import { AniListError, animeByMalIds } from "@/lib/anilist";
import { importEntries, type ImportRow } from "@/lib/watchlist";
import type { WatchStatus } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const STATUS: Record<string, WatchStatus> = {
  watching: "watching",
  completed: "completed",
  "on-hold": "on_hold",
  dropped: "dropped",
  "plan to watch": "plan",
  // numeric codes used by some MAL exports
  "1": "watching",
  "2": "completed",
  "3": "on_hold",
  "4": "dropped",
  "6": "plan",
};
const MAX_ROWS = 300; // per request; the page sends a big list in chunks

/**
 * POST /api/import/mal  { items: [{ malId, status, watched, score }], overwrite }
 * The browser parses the user's own MAL export file; here we map MAL ids → AniList titles and save.
 */
export async function POST(req: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { items?: unknown; overwrite?: unknown } | null;
  if (!body || !Array.isArray(body.items)) return NextResponse.json({ error: "items required" }, { status: 400 });
  if (body.items.length > MAX_ROWS) return NextResponse.json({ error: `Send at most ${MAX_ROWS} items at a time` }, { status: 400 });

  const items = body.items
    .map((x) => x as { malId?: unknown; status?: unknown; watched?: unknown; score?: unknown; title?: unknown })
    .map((x) => ({
      malId: Math.trunc(Number(x.malId)),
      status: STATUS[String(x.status ?? "").trim().toLowerCase()],
      watched: Math.max(0, Math.min(20000, Math.trunc(Number(x.watched) || 0))),
      score: Math.max(0, Math.min(10, Math.trunc(Number(x.score) || 0))),
      title: typeof x.title === "string" ? x.title.slice(0, 200) : "",
    }))
    .filter((x) => Number.isFinite(x.malId) && x.malId > 0 && x.status);

  let found: Awaited<ReturnType<typeof animeByMalIds>>;
  try {
    found = await animeByMalIds([...new Set(items.map((x) => x.malId))]);
  } catch (e) {
    if (e instanceof AniListError && (e.status === 429 || e.status >= 500)) {
      return NextResponse.json({ error: "AniList is busy. Retrying shortly…", retryAfter: 30 }, { status: 503 });
    }
    throw e;
  }

  const rows: ImportRow[] = [];
  const missing: string[] = [];
  for (const x of items) {
    const a = found.get(x.malId);
    if (!a) {
      missing.push(x.title || `MAL #${x.malId}`);
      continue;
    }
    const total = a.episodes ?? null;
    const episode = x.status === "completed" && total ? total : total ? Math.min(x.watched, total) : x.watched;
    rows.push({
      kind: "anime",
      mediaId: a.id,
      title: a.title,
      poster: a.poster,
      date: a.date,
      status: x.status,
      episode: episode || null,
      totalEpisodes: total,
      rating: x.score > 0 ? x.score : null,
    });
  }
  const res = await importEntries(userId, rows, body.overwrite === true);
  return NextResponse.json({ ...res, notFound: missing.length, missing: missing.slice(0, 20) });
}
