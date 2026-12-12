import { handle, jsonBody } from "@/lib/api";
import { fixEvent, parsePick, undoEvent, userFromBearer } from "@/lib/autotrack";
import { SocialError } from "@/lib/social";

export const dynamic = "force-dynamic";

// DELETE /api/autotrack/events/<id>  (Authorization: Bearer rt_…) → undo one auto-tracked event
// (list entry and watch count go back to how they were).
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const userId = await userFromBearer(req);
    const { id } = await params;
    await undoEvent(userId, id);
    return { ok: true };
  });
}

// PATCH /api/autotrack/events/<id>  { kind, mediaId, remember? }  (Bearer) → confirm or correct the title.
// Re-applies the event under the picked title and, unless remember is false, uses that title next time
// the same name plays on the same site.
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const userId = await userFromBearer(req);
    const { id } = await params;
    const body = await jsonBody(req);
    const pick = parsePick(body);
    if (!pick) throw new SocialError("kind and mediaId are required");
    return fixEvent(userId, id, pick, body.remember !== false);
  });
}
