// /api/autotrack-token — lives outside /api/autotrack/ so it keeps the Auth0 session proxy.
import { handle } from "@/lib/api";
import { requireViewer } from "@/lib/social";
import { createToken, revokeTokens, tokenInfo } from "@/lib/autotrack";

export const dynamic = "force-dynamic";

// Signed-in (Auth0 session) management of the extension's personal token.
export async function GET() {
  return handle(async () => {
    const v = await requireViewer();
    return { token: await tokenInfo(v.id) };
  });
}

// POST → a new token, shown once. Any older token stops working.
export async function POST() {
  return handle(async () => {
    const v = await requireViewer();
    return { token: await createToken(v.id) };
  });
}

export async function DELETE() {
  return handle(async () => {
    const v = await requireViewer();
    await revokeTokens(v.id);
    return { ok: true };
  });
}
