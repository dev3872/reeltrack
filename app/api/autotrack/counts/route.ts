import { handle, jsonBody } from "@/lib/api";
import { listCounts, parseTitleRef, setCount, userFromBearer } from "@/lib/autotrack";

export const dynamic = "force-dynamic";

// GET /api/autotrack/counts?kind=tv&mediaId=1418  (Bearer) → how many times each episode was watched.
export async function GET(req: Request) {
  return handle(async () => {
    const userId = await userFromBearer(req);
    const u = new URL(req.url).searchParams;
    const { kind, mediaId } = parseTitleRef(u.get("kind"), u.get("mediaId"));
    return { counts: await listCounts(userId, kind, mediaId) };
  });
}

// PUT /api/autotrack/counts  { kind, mediaId, season?, episode?, count }  (Bearer) → set a count by hand.
export async function PUT(req: Request) {
  return handle(async () => {
    const userId = await userFromBearer(req);
    return { row: await setCount(userId, await jsonBody(req)) };
  });
}
