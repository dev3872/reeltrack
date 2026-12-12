import { handle, jsonBody } from "@/lib/api";
import { createLog, requireViewer } from "@/lib/social";
import { getEntry, upsertEntry } from "@/lib/watchlist";
import { isKind } from "@/lib/types";
import { airsLabel, releaseInfo } from "@/lib/release";
import { SocialError } from "@/lib/social";

export const dynamic = "force-dynamic";

// POST /api/logs  { kind, mediaId, title, poster, rating, vibes[], text, spoiler, rewatch, visibility, watchedAt }
export async function POST(req: Request) {
  return handle(async () => {
    const v = await requireViewer();
    const body = await jsonBody(req);
    const k = String(body.kind ?? "");
    const mid = String(body.mediaId ?? "");
    if (isKind(k) && /^\d{1,12}$/.test(mid)) {
      const info = await releaseInfo(k, mid).catch(() => null); // unknown never blocks
      if (info && !info.released) {
        throw new SocialError(`You can’t log this yet — it ${info.releaseDate ? `releases ${airsLabel(info.releaseDate).replace(/^airs /, "")}` : "hasn’t been released"}.`, 409);
      }
    }
    const id = await createLog(v.id, body);
    // Logging a movie marks it watched on your list too.
    const kind = String(body.kind);
    if (kind === "movie" && isKind(kind)) {
      const existing = await getEntry(v.id, kind, String(body.mediaId));
      if (!existing || existing.status !== "completed") {
        await upsertEntry(v.id, kind, String(body.mediaId), { status: "completed", title: body.title, poster: body.poster });
      }
    }
    return { id };
  });
}
