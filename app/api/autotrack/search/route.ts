import { handle } from "@/lib/api";
import { searchTitles, userFromBearer } from "@/lib/autotrack";

export const dynamic = "force-dynamic";

// GET /api/autotrack/search?q=<name>&episode=1  (Bearer) → candidates for "pick the right title".
// TMDB/AniList answers are cached for a day, so repeated searches cost no external calls.
export async function GET(req: Request) {
  return handle(async () => {
    await userFromBearer(req);
    const u = new URL(req.url).searchParams;
    return { results: await searchTitles(u.get("q") ?? "", u.get("episode") === "1") };
  });
}
