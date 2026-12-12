import { notFound } from "next/navigation";
import { getViewer } from "@/lib/social";
import { details } from "@/lib/tmdb";
import { animeDetails } from "@/lib/anilist";
import { isKind } from "@/lib/types";
import { year } from "@/lib/format";
import { SignInPrompt } from "@/components/SignInPrompt";
import { LogForm } from "@/components/LogForm";
import { getEntry } from "@/lib/watchlist";
import { airsLabel, releaseInfo } from "@/lib/release";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Log a watch" };

export default async function LogTitlePage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (!isKind(kind) || !/^\d{1,12}$/.test(id)) notFound();
  const viewer = await getViewer();
  if (!viewer) return <SignInPrompt title="Keep a watch diary" text="Sign in to rate, review and share what you watch." returnTo={`/log/${kind}/${id}`} />;

  let title: string, poster: string | null, subtitle: string;
  if (kind === "anime") {
    const d = await animeDetails(id);
    title = d.item.title;
    poster = d.poster;
    subtitle = ["Anime", year(d.item.date)].filter(Boolean).join(" · ");
  } else {
    const d = await details(kind, id);
    title = d.title;
    poster = d.poster;
    subtitle = [kind === "movie" ? "Movie" : "TV series", year(d.date)].filter(Boolean).join(" · ");
  }
  const rel = await releaseInfo(kind, id).catch(() => null);
  if (rel && !rel.released) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <div className="mx-auto w-24 overflow-hidden rounded-xl bg-panel-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {poster && <img src={poster} alt="" className="aspect-[2/3] w-full object-cover" />}
        </div>
        <h1 className="font-display mt-5 text-2xl font-semibold">{title} isn’t out yet</h1>
        <p className="mt-2 text-sm text-muted">
          {rel.releaseDate ? `It ${airsLabel(rel.releaseDate).replace(/^airs/, "releases")}.` : "There’s no release date yet."} You can log and rate it once it’s out.
        </p>
        <Link href={`/title/${kind}/${id}`} className="mt-6 inline-flex h-12 items-center rounded-xl bg-accent px-6 font-semibold text-ink">
          Add it to Plan to watch
        </Link>
      </div>
    );
  }
  const entry = await getEntry(viewer.id, kind, id).catch(() => null);
  return <LogForm kind={kind} mediaId={id} title={title} poster={poster} subtitle={subtitle} seenBefore={entry?.status === "completed"} />;
}
