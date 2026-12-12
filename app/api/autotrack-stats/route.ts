import { handle } from "@/lib/api";
import { requireViewer } from "@/lib/social";
import { watchStats } from "@/lib/autotrack";

export const dynamic = "force-dynamic";

// GET /api/autotrack-stats?days=30 → the same numbers for the signed-in user, for a stats card in the app.
export async function GET(req: Request) {
  return handle(async () => {
    const v = await requireViewer();
    const days = Math.min(365, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 30));
    return watchStats(v.id, days);
  });
}
