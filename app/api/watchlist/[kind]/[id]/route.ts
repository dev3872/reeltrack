import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth0";
import { deleteEntry, getEntry, upsertEntry, ValidationError } from "@/lib/watchlist";
import { isKind } from "@/lib/types";
import { airsLabel, isAired, releaseInfo, type ReleaseInfo } from "@/lib/release";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ kind: string; id: string }> };

async function guard(ctx: Ctx) {
  const userId = await getUserId();
  if (!userId) return { error: NextResponse.json({ error: "Not signed in" }, { status: 401 }) } as const;
  const { kind, id } = await ctx.params;
  if (!isKind(kind) || !/^\d{1,12}$/.test(id)) {
    return { error: NextResponse.json({ error: "Bad title id" }, { status: 400 }) } as const;
  }
  return { userId, kind, id } as const;
}

export async function GET(_req: Request, ctx: Ctx) {
  const g = await guard(ctx);
  if ("error" in g) return g.error;
  return NextResponse.json({ entry: await getEntry(g.userId, g.kind, g.id) });
}

// PUT creates or updates: { status?, title?, poster?, date?, season?, episode?, totalEpisodes?, rating?, notes? }
export async function PUT(req: Request, ctx: Ctx) {
  const g = await guard(ctx);
  if ("error" in g) return g.error;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "JSON body required" }, { status: 400 });
  const b = body as Record<string, unknown>;

  // Don't allow marking things that haven't been released yet.
  const episode = "episode" in b ? Number(b.episode) : NaN;
  const wantsProgress = g.kind !== "movie" && Number.isFinite(episode) && episode > 0;
  const wantsWatched = b.status === "watching" || b.status === "completed";
  if (wantsProgress || wantsWatched) {
    // Unknown release data (API down) never blocks the user.
    const info: ReleaseInfo | null = await releaseInfo(g.kind, g.id).catch(() => null);
    if (info) {
      if (wantsWatched && !info.released) {
        return NextResponse.json(
          { error: `This isn’t out yet${info.releaseDate ? ` — it releases ${airsLabel(info.releaseDate).replace(/^airs /, "")}` : ""}. Add it to Plan to watch instead.`, code: "not_released" },
          { status: 409 },
        );
      }
      if (wantsProgress) {
        const season = "season" in b ? Number(b.season) || null : ((await getEntry(g.userId, g.kind, g.id))?.season ?? null);
        if (!isAired(info, season, episode)) {
          const n = info.next;
          const label = g.kind === "tv" ? `S${season ?? 1} E${episode}` : `Episode ${episode}`;
          const when = n && n.episode === episode && (g.kind !== "tv" || n.season === season) ? airsLabel(n.at) : "hasn’t aired yet";
          return NextResponse.json({ error: `${label} ${when}. You can mark it once it’s out.`, code: "not_aired", latest: info.latest }, { status: 409 });
        }
      }
    }
  }

  try {
    const entry = await upsertEntry(g.userId, g.kind, g.id, b);
    return NextResponse.json({ entry });
  } catch (e) {
    if (e instanceof ValidationError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const g = await guard(ctx);
  if ("error" in g) return g.error;
  const removed = await deleteEntry(g.userId, g.kind, g.id);
  return NextResponse.json({ removed });
}
