import { handle } from "@/lib/api";
import { userFromBearer, watchStats } from "@/lib/autotrack";

export const dynamic = "force-dynamic";

// GET /api/autotrack/stats?days=7  (Authorization: Bearer rt_…) → time watched, for the extension popup.
export async function GET(req: Request) {
  return handle(async () => {
    const userId = await userFromBearer(req);
    const days = Math.min(365, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 7));
    return watchStats(userId, days);
  });
}
