import { NextResponse } from "next/server";
import { getUserId } from "@/lib/auth0";
import { listEntries } from "@/lib/watchlist";
import { STATUS_LABEL } from "@/lib/types";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

// Quote every cell; neutralise spreadsheet formulas (=, +, -, @) so a title can't run as a formula.
const cell = (v: unknown) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

/** GET /api/export → the signed-in user's list as a CSV download. */
export async function GET() {
  const userId = await getUserId();
  if (!userId) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const entries = await listEntries(userId);
  const header = ["Type", "Title", "Status", "Season", "Episode", "Total episodes", "My rating (1-10)", "Notes", "Added", "Updated", "Link"];
  const lines = [header.map(cell).join(",")];
  for (const e of entries) {
    lines.push(
      [
        e.kind === "tv" ? "TV" : e.kind === "movie" ? "Movie" : "Anime",
        e.title,
        STATUS_LABEL[e.status],
        e.season ?? "",
        e.episode ?? "",
        e.totalEpisodes ?? "",
        e.rating ?? "",
        e.notes ?? "",
        e.addedAt.slice(0, 10),
        e.updatedAt.slice(0, 10),
        `${SITE_URL}/title/${e.kind}/${e.mediaId}`,
      ]
        .map(cell)
        .join(","),
    );
  }
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse("﻿" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reeltrack-list-${date}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
