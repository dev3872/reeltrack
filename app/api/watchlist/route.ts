import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth0";
import { listEntries } from "@/lib/watchlist";
import { isStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

// GET /api/watchlist?status=watching
export async function GET(req: Request) {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const status = new URL(req.url).searchParams.get("status");
  const entries = await listEntries(userId, isStatus(status) ? status : undefined);
  return NextResponse.json({ entries });
}
