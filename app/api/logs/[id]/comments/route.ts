import { handle, jsonBody } from "@/lib/api";
import { addComment, getViewer, listComments, requireViewer } from "@/lib/social";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const v = await getViewer();
    return { comments: await listComments(v?.id ?? null, (await ctx.params).id) };
  });
}

// POST { text, parentId? }
export async function POST(req: Request, ctx: Ctx) {
  return handle(async () => {
    const v = await requireViewer();
    const body = await jsonBody(req);
    const logId = (await ctx.params).id;
    await addComment(v.id, logId, String(body.text ?? ""), typeof body.parentId === "string" ? body.parentId : null);
    return { comments: await listComments(v.id, logId) };
  });
}
