import { handle, jsonBody } from "@/lib/api";
import { parseWatched, recentEvents, recordWatched, userFromBearer } from "@/lib/autotrack";

export const dynamic = "force-dynamic";

// POST /api/autotrack/watched  (Authorization: Bearer rt_…)
// { source, title, season?, episode?, episodeTitle?, key }
// Sent by the browser extension once per finished episode or movie. One cheap call each.
export async function POST(req: Request) {
  return handle(async () => {
    const userId = await userFromBearer(req);
    const w = parseWatched(await jsonBody(req));
    return recordWatched(userId, w);
  });
}

// GET /api/autotrack/watched  (Authorization: Bearer rt_…) → the last 20 auto-tracked events, for the popup.
export async function GET(req: Request) {
  return handle(async () => {
    const userId = await userFromBearer(req);
    return { events: await recentEvents(userId) };
  });
}
