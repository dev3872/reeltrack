import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { details, episode as tmdbEpisode, episodeSlug, img, parseEpisodeSlug, TmdbError } from "@/lib/tmdb";
import { animeDetails, animeEpisodeAiring } from "@/lib/anilist";
import { getViewer } from "@/lib/social";
import { getEntry } from "@/lib/watchlist";
import { fmtDate, runtime } from "@/lib/format";
import { shareMeta } from "@/lib/seo";
import { ShareButton } from "@/components/ShareButton";
import { EpisodeProgress } from "@/components/EpisodeProgress";
import { IconStar } from "@/components/Icons";
import { airsLabel, isAired, releaseInfo } from "@/lib/release";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ kind: string; id: string; ep: string }> };

type Ep = {
  kind: "tv" | "anime";
  id: string;
  series: string;
  poster: string | null;
  image: string | null; // 16:9 still or banner
  label: string; // "S2 · E5" or "Episode 1181"
  short: string; // "S2 E5" or "Ep 1181"
  name: string | null;
  overview: string | null;
  date: string | null;
  meta: string[];
  season: number | null;
  episode: number;
  totalEpisodes: number | null;
  prev: string | null;
  next: string | null;
};

async function load(kind: string, id: string, ep: string): Promise<Ep | null> {
  if (!/^\d{1,12}$/.test(id)) return null;
  if (kind === "tv") {
    const se = parseEpisodeSlug(ep);
    if (!se) return null;
    let show: Awaited<ReturnType<typeof details>>;
    let e: Awaited<ReturnType<typeof tmdbEpisode>>;
    try {
      [show, e] = await Promise.all([details("tv", id), tmdbEpisode(id, se.season, se.episode)]);
    } catch (err) {
      if (err instanceof TmdbError && err.message.includes("404")) return null;
      throw err;
    }
    const seasons = (show.raw.seasons ?? []).filter((s) => s.season_number > 0 && s.episode_count > 0).sort((a, b) => a.season_number - b.season_number);
    const cur = seasons.find((s) => s.season_number === se.season);
    const prevSeason = [...seasons].reverse().find((s) => s.season_number < se.season);
    const nextSeason = seasons.find((s) => s.season_number > se.season);
    const prev = se.episode > 1 ? episodeSlug(se.season, se.episode - 1) : prevSeason ? episodeSlug(prevSeason.season_number, prevSeason.episode_count) : null;
    const next = cur && se.episode < cur.episode_count ? episodeSlug(se.season, se.episode + 1) : nextSeason ? episodeSlug(nextSeason.season_number, 1) : null;
    return {
      kind: "tv",
      id,
      series: show.title,
      poster: show.poster,
      image: img(e.still_path, "w780") ?? img(show.raw.backdrop_path, "w780"),
      label: `S${se.season} · E${se.episode}`,
      short: `S${se.season} E${se.episode}`,
      name: e.name || null,
      overview: e.overview || null,
      date: e.air_date,
      meta: [e.air_date ? fmtDate(e.air_date) : "", runtime(e.runtime), e.vote_average ? `★ ${e.vote_average.toFixed(1)}` : ""].filter(Boolean),
      season: se.season,
      episode: se.episode,
      totalEpisodes: null,
      prev: prev ? `/title/tv/${id}/episode/${prev}` : null,
      next: next ? `/title/tv/${id}/episode/${next}` : null,
    };
  }
  if (kind === "anime") {
    if (!/^\d{1,5}$/.test(ep)) return null;
    const n = Number(ep);
    let a: Awaited<ReturnType<typeof animeDetails>>;
    try {
      a = await animeDetails(id);
    } catch (err) {
      if (err instanceof Error && /404|Not Found/i.test(err.message)) return null;
      throw err;
    }
    const max = a.raw.episodes ?? a.raw.nextAiringEpisode?.episode ?? null;
    if (n < 1 || (max !== null && n > max)) return null;
    const airing = await animeEpisodeAiring(id, n);
    const upcoming = airing ? new Date(airing).getTime() > Date.now() : false;
    return {
      kind: "anime",
      id,
      series: a.item.title,
      poster: a.poster,
      image: a.raw.bannerImage,
      label: `Episode ${n}`,
      short: `Ep ${n}`,
      name: null,
      overview: null,
      date: airing,
      meta: [airing ? `${upcoming ? "Airs" : "Aired"} ${fmtDate(airing)}` : "", a.raw.duration ? `${a.raw.duration} min` : "", a.raw.episodes ? `of ${a.raw.episodes}` : ""].filter(Boolean),
      season: null,
      episode: n,
      totalEpisodes: a.raw.episodes,
      prev: n > 1 ? `/title/anime/${id}/episode/${n - 1}` : null,
      // No known last episode: no "next" link, so link-following crawlers can't walk episode numbers forever.
      next: max !== null && n < max ? `/title/anime/${id}/episode/${n + 1}` : null,
    };
  }
  return null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { kind, id, ep } = await params;
  const e = await load(kind, id, ep);
  if (!e) notFound();
  const title = `${e.series} ${e.short}${e.name ? ` · ${e.name}` : ""}`;
  return shareMeta({
    title,
    description: e.overview ?? `${e.series} ${e.label}${e.meta.length ? ` · ${e.meta.join(" · ")}` : ""}. Track it with friends on ReelTrack.`,
    path: `/title/${kind}/${id}/episode/${ep}`,
    image: e.image ?? e.poster,
    // TMDB stills are 16:9 at w780; AniList banners are ~1900×400.
    imageWidth: e.image ? (e.kind === "tv" ? 780 : 1900) : 500,
    imageHeight: e.image ? (e.kind === "tv" ? 439 : 400) : 750,
    type: "video.episode",
  });
}

export default async function EpisodePage({ params }: Params) {
  const { kind, id, ep } = await params;
  const e = await load(kind, id, ep);
  if (!e) notFound();
  const viewer = await getViewer().catch(() => null);
  const [entry, rel] = await Promise.all([
    viewer ? getEntry(viewer.id, e.kind, id).catch(() => null) : Promise.resolve(null),
    releaseInfo(e.kind, id).catch(() => null),
  ]);
  // Same rule the server enforces: no marking episodes that haven't aired.
  const aired = rel ? isAired(rel, e.season, e.episode) : !e.date || e.date <= new Date(Date.now() + 86_400_000).toISOString();
  const airsText = (() => {
    const label = airsLabel(e.date);
    return label === "hasn’t aired yet" ? "Not out yet" : label.charAt(0).toUpperCase() + label.slice(1);
  })();
  const path = `/title/${kind}/${id}/episode/${ep}`;
  const shareText = `${e.series} ${e.short}${e.name ? ` “${e.name}”` : ""} on ReelTrack`;

  return (
    <article className="md:mx-auto md:max-w-3xl md:pt-6">
      <div className="relative aspect-video w-full overflow-hidden bg-panel-2 md:rounded-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {e.image ? <img src={e.image} alt="" className="h-full w-full object-cover" /> : e.poster && <img src={e.poster} alt="" className="h-full w-full object-cover opacity-40 blur-sm" />}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
        <Link href={`/title/${kind}/${id}`} className="absolute left-3 top-3 flex h-10 items-center gap-1.5 rounded-full bg-ink/70 px-3 text-sm font-semibold backdrop-blur">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
            <path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {e.series}
        </Link>
      </div>

      <div className="-mt-10 relative px-4 md:px-0">
        <p className="text-sm font-semibold uppercase tracking-widest text-accent">{e.label}</p>
        <h1 className="font-display mt-1 text-2xl font-bold leading-tight md:text-3xl">{e.name ?? e.series}</h1>
        {e.name && <p className="mt-0.5 text-sm text-muted">{e.series}</p>}
        {e.meta.length > 0 && <p className="mt-2 text-sm text-muted">{e.meta.join(" · ")}</p>}

        <div className="mt-5 flex gap-2">
          <EpisodeProgress
            kind={e.kind}
            mediaId={id}
            title={e.series}
            poster={e.poster}
            season={e.season}
            episode={e.episode}
            totalEpisodes={e.totalEpisodes}
            current={entry ? { season: entry.season ?? null, episode: entry.episode ?? null } : null}
            signedIn={!!viewer}
            returnTo={path}
            aired={aired}
            airsText={airsText}
          />
          <ShareButton path={path} text={shareText} title={`${e.series} ${e.short}`} />
        </div>

        {e.overview && <p className="mt-6 whitespace-pre-line leading-relaxed text-white/85">{e.overview}</p>}

        <nav className="mt-8 grid grid-cols-2 gap-2" aria-label="Episodes">
          {e.prev ? (
            <Link href={e.prev} className="rounded-2xl border border-line bg-panel p-3 text-sm hover:border-white/30">
              <span className="block text-xs text-muted">Previous</span>
              <span className="font-semibold">{e.prev.split("/episode/")[1].toUpperCase().replace("E", " E").replace(/^(\d)/, "Ep $1")}</span>
            </Link>
          ) : (
            <span />
          )}
          {e.next && (
            <Link href={e.next} className="rounded-2xl border border-line bg-panel p-3 text-right text-sm hover:border-white/30">
              <span className="block text-xs text-muted">Next</span>
              <span className="font-semibold">{e.next.split("/episode/")[1].toUpperCase().replace("E", " E").replace(/^(\d)/, "Ep $1")}</span>
            </Link>
          )}
        </nav>

        <Link href={`/log/${kind}/${id}`} className="mt-3 flex h-12 items-center justify-center gap-2 rounded-xl border border-line font-semibold hover:border-white/30">
          <IconStar className="h-4 w-4 text-accent-2" /> Rate &amp; review {e.series}
        </Link>
      </div>
    </article>
  );
}
