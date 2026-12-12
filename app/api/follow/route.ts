import { handle, jsonBody } from "@/lib/api";
import { requireViewer, toggleFollow } from "@/lib/social";

export const dynamic = "force-dynamic";

// POST { userId } → toggles following, returns { following }
export async function POST(req: Request) {
  return handle(async () => {
    const v = await requireViewer();
    const body = await jsonBody(req);
    return toggleFollow(v.id, String(body.userId ?? ""));
  });
}
