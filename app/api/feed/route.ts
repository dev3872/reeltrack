import { handle } from "@/lib/api";
import { feed, requireViewer } from "@/lib/social";

export const dynamic = "force-dynamic";

// GET /api/feed?scope=friends|everyone&before=<ISO date>
export async function GET(req: Request) {
  return handle(async () => {
    const v = await requireViewer();
    const sp = new URL(req.url).searchParams;
    const scope = sp.get("scope") === "everyone" ? "everyone" : "friends";
    return feed(v.id, scope, sp.get("before") ?? undefined);
  });
}
