import { handle } from "@/lib/api";
import { deleteComment, requireViewer } from "@/lib/social";

export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const v = await requireViewer();
    await deleteComment(v.id, (await ctx.params).id);
    return { ok: true };
  });
}
