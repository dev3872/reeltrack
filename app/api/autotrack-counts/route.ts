import { handle, jsonBody } from "@/lib/api";
import { requireViewer } from "@/lib/social";
import { listCounts, parseTitleRef, setCount } from "@/lib/autotrack";

export const dynamic = "force-dynamic";

// Same as /api/autotrack/counts, for the signed-in user in the app (title page "Watched N times").
export async function GET(req: Request) {
  return handle(async () => {
    const v = await requireViewer();
    const u = new URL(req.url).searchParams;
    const { kind, mediaId } = parseTitleRef(u.get("kind"), u.get("mediaId"));
    return { counts: await listCounts(v.id, kind, mediaId) };
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    const v = await requireViewer();
    return { row: await setCount(v.id, await jsonBody(req)) };
  });
}
