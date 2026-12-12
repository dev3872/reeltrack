import Link from "next/link";
import { titleSocial, type Viewer } from "@/lib/social";
import type { MediaKind } from "@/lib/types";
import { stars } from "@/lib/format";
import { Avatar } from "./Avatar";
import { LogCard } from "./LogCard";

type Sort = "popular" | "friends" | "recent";

export function parseSort(v: string | undefined): Sort {
  return v === "friends" || v === "recent" ? v : "popular";
}

/** Community rating, friends' activity and reviews for a title. */
export async function TitleSocial({ kind, id, viewer, sort }: { kind: MediaKind; id: string; viewer: Viewer | null; sort: Sort }) {
  const data = await titleSocial(viewer?.id ?? null, kind, id, sort).catch(() => null);
  if (!data) return null;
  const { summary, reviews, friends } = data;
  const max = Math.max(1, ...summary.histogram.map((h) => h.count));
  const base = `/title/${kind}/${id}`;

  return (
    <section id="reviews" className="mt-10 px-4 md:px-6">
      <div className="grid gap-6 md:grid-cols-[320px_1fr]">
        <div>
          <h2 className="mb-3 text-lg font-bold">ReelTrack rating</h2>
          <div className="flex items-center gap-5 rounded-2xl bg-panel p-4">
            <div className="shrink-0 text-center">
              <p className="font-display text-4xl font-bold">{summary.avg ?? "–"}</p>
              <p className="text-sm tracking-wide text-accent-2">{stars(summary.avg ? Math.round(summary.avg * 2) / 2 : null) || "No ratings"}</p>
              <p className="mt-1 text-xs text-muted">
                {summary.count} {summary.count === 1 ? "rating" : "ratings"}
              </p>
            </div>
            <div className="flex flex-1 flex-col gap-1.5">
              {summary.histogram.map((h) => (
                <div key={h.stars} className="flex items-center gap-2 text-[11px] text-muted">
                  <span className="w-2">{h.stars}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-panel-2">
                    <div className="h-full bg-accent-2" style={{ width: `${(h.count / max) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          {friends.length > 0 && (
            <div className="mt-3 flex items-center gap-3">
              <div className="flex -space-x-2">
                {friends.map((f) => (
                  <Link key={f.user.id} href={`/u/${f.user.handle}`} className="rounded-full ring-2 ring-ink" aria-label={f.user.name}>
                    <Avatar user={f.user} size={28} />
                  </Link>
                ))}
              </div>
              <p className="text-sm text-muted">
                <span className="font-semibold text-white">{friends[0].user.name.split(" ")[0]}</span>
                {friends[0].rating ? ` rated it ${friends[0].rating}` : " watched it"}
                {friends.length > 1 ? ` · ${friends.length - 1} more you follow` : ""}
              </p>
            </div>
          )}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Reviews</h2>
            <div className="flex gap-1.5">
              {(["popular", "recent", ...(viewer ? (["friends"] as const) : [])] as Sort[]).map((s) => (
                <Link
                  key={s}
                  href={`${base}?sort=${s}#reviews`}
                  scroll={false}
                  className={`h-8 rounded-full border px-3 text-xs font-semibold capitalize leading-[1.9rem] ${sort === s ? "border-white bg-white text-ink" : "border-line text-muted hover:text-white"}`}
                >
                  {s === "friends" ? "Following" : s}
                </Link>
              ))}
            </div>
          </div>
          {reviews.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-line bg-panel p-4 text-sm text-muted">
              {sort === "friends" ? "Nobody you follow has reviewed this yet." : "No reviews yet. "}
              {sort !== "friends" && (
                <Link href={`/log/${kind}/${id}`} className="font-semibold text-accent">
                  Write the first one
                </Link>
              )}
            </p>
          ) : (
            reviews.map((r) => <LogCard key={r.id} log={r} signedIn={!!viewer} showTitle={false} />)
          )}
        </div>
      </div>
    </section>
  );
}
