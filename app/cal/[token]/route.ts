import { calendarEvents, toIcs, userForFeed } from "@/lib/calendar";
import { SITE_URL } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** GET /cal/<secret>.ics — the user's release calendar for Google/Apple/Outlook subscriptions. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const userId = await userForFeed(token.replace(/\.ics$/, ""));
  if (!userId) return new Response("Not found", { status: 404 });
  const { events } = await calendarEvents(userId);
  return new Response(toIcs(events, SITE_URL), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="reeltrack.ics"',
      "Cache-Control": "private, max-age=1800",
      "X-Robots-Tag": "noindex",
    },
  });
}
