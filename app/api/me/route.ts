import { handle, jsonBody } from "@/lib/api";
import { requireViewer, updateProfile } from "@/lib/social";

export const dynamic = "force-dynamic";

// PATCH { name?, handle?, bio? }
export async function PATCH(req: Request) {
  return handle(async () => {
    const v = await requireViewer();
    return { profile: await updateProfile(v.id, await jsonBody(req)) };
  });
}
