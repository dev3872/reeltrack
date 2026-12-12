import { handle, jsonBody } from "@/lib/api";
import { requireViewer, SocialError, toggleLike } from "@/lib/social";

export const dynamic = "force-dynamic";

// POST { type: "log" | "comment", id } → toggles the like, returns { liked, count }
export async function POST(req: Request) {
  return handle(async () => {
    const v = await requireViewer();
    const body = await jsonBody(req);
    if (body.type !== "log" && body.type !== "comment") throw new SocialError("Bad type");
    return toggleLike(v.id, body.type, String(body.id ?? ""));
  });
}
