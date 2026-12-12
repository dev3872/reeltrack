import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getViewer } from "@/lib/social";
import { TitleSocial, parseSort } from "@/components/TitleSocial";
import Link from "next/link";
import { details, episodeSlug, img, REGION, TmdbError, type ProviderSet } from "@/lib/tmdb";
import { animeDetails, seasonLabel, untilLabel } from "@/lib/anilist";
import { getEntry } from "@/lib/watchlist";
import { isKind, type MediaKind, type WatchEntry } from "@/lib/types";
import { fmtDate, runtime, year } from "@/lib/format";
import { TrackPanel } from "@/components/TrackPanel";
import { Rail } from "@/components/Rail";
import { IconPlay, IconStar } from "@/components/Icons";
import { ShareButton } from "@/components/ShareButton";
import { AnimeEpisodes, TvEpisodes } from "@/components/Episodes";
import { shareMeta, clip } from "@/lib/seo";
import { airsLabel, releaseInfo, type ReleaseInfo } from "@/lib/release";
import { compact, malStats } from "@/lib/mal";
import { Suspense } from "react";
import WatchCounts from "@/components/WatchCounts";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ kind: string; id: string }>; searchParams?: Promise<{ sort?: string; season?: string; eps?: string }> };

// Rich link previews (WhatsApp, Telegram, X, Facebook…) for every title page.
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { kind, id } = await params;
  if (!isKind(kind) || !/^\d{1,12}$/.test(id)) notFound();
  const path = `/title/${kind}/${id}`;
  try {
    if (kind === "anime") {
      const a = await animeDetails(id);
      return shareMeta({
        title: `${a.item.title} (anime)`,
        description: a.description || null,
        path,
        image: a.poster,
        imageWidth: 460,
        imageHeight: 650,
        type: "video.tv_show",
      });
    }
    if (kind === "movie" || kind === "tv") {
      const d = await details(kind, id);
      const backdrop = img(d.raw.backdrop_path, "w780");
      return shareMeta({
        title: `${d.title}${year(d.date) ? ` (${year(d.date)})` : ""}`,
        description: clip(d.raw.overview || "", 200) || null,
        path,
        image: backdrop ?? img(d.raw.poster_path, "w500"),
        imageWidth: backdrop ? 780 : 500,
        imageHeight: backdrop ? 439 : 750,
        type: kind === "movie" ? "video.movie" : "video.tv_show",
      });
    }
  } catch (e) {
    if (e instanceof TmdbError && e.message.includes("404")) notFound();
    if (e instanceof Error && kind === "anime" && /404|Not Found/i.test(e.message)) notFound();
  }
  return { title: "Title" };
}

export default async function TitlePage({ params, searchParams }: Params) {
  const { kind, id } = await params;
  if (!isKind(kind) || !/^\d{1,12}$/.test(id)) notFound();
  const sp = await searchParams;
  const sort = parseSort(sp?.sort);
  const seasonParam = Number(sp?.season) || null;
  const epsParam = Number(sp?.eps) || null;

  const viewer = await getViewer().catch(() => null);
  const userId = viewer?.id ?? null;
  let entry: WatchEntry | null = null;
  if (userId) entry = await getEntry(userId, kind, id).catch(() => null);

  const returnTo = `/title/${kind}/${id}`;
  return kind === "anime" ? (
    <AnimeView id={id} entry={entry} signedIn={!!userId} returnTo={returnTo} epsFrom={epsParam} social={<TitleSocial kind="anime" id={id} viewer={viewer} sort={sort} />} />
  ) : (
    <TmdbView kind={kind} id={id} entry={entry} signedIn={!!userId} returnTo={returnTo} seasonParam={seasonParam} social={<TitleSocial kind={kind} id={id} viewer={viewer} sort={sort} />} />
  );
}

async function TmdbView({
  kind,
  id,
  entry,
  signedIn,
  returnTo,
  social,
  seasonParam,
}: {
  kind: Exclude<MediaKind, "anime">;
  id: string;
  entry: WatchEntry | null;
  signedIn: boolean;
  returnTo: string;
  social: React.ReactNode;
  seasonParam: number | null;
}) {
  let d: Awaited<ReturnType<typeof details>>;
  try {
    d = await details(kind, id);
  } catch (e) {
    if (e instanceof TmdbError && e.message.includes("404")) notFound();
    throw e;
  }
  const r = d.raw;
  const rel = await releaseInfo(kind, id).catch(() => null);
  const rt = releaseTexts(rel, kind);
  const facts = [
    kind === "movie" ? "Movie" : "TV Series",
    year(d.date),
    kind === "movie" ? runtime(r.runtime) : r.number_of_seasons ? `${r.number_of_seasons} season${r.number_of_seasons > 1 ? "s" : ""}` : "",
    r.status,
  ].filter(Boolean);

  const upcoming =
    kind === "tv" && r.next_episode_to_air
      ? `Next: S${r.next_episode_to_air.season_number} E${r.next_episode_to_air.episode_number} on ${fmtDate(r.next_episode_to_air.air_date)}`
      : kind === "movie" && d.date && d.date > new Date().toISOString().slice(0, 10)
        ? `Releases ${fmtDate(d.date)} in ${REGION}`
        : null;

  return (
    <article>
      <Backdrop src={d.backdrop} />
      <Header
        poster={d.poster}
        title={d.title}
        tagline={r.tagline}
        facts={facts}
        score={r.vote_average ? r.vote_average : null}
        genres={r.genres.map((g) => g.name)}
        upcoming={upcoming}
        upcomingHref={kind === "tv" && r.next_episode_to_air ? `/title/tv/${id}/episode/${episodeSlug(r.next_episode_to_air.season_number, r.next_episode_to_air.episode_number)}` : null}
      >
        <div className="mb-3 flex gap-2">
          <LogButton kind={kind} id={id} released={rt.released} releaseText={rt.releaseText} />
          <ShareButton path={`/title/${kind}/${id}`} text={`${d.title} on ReelTrack`} />
        </div>
        <TrackPanel
          kind={kind}
          mediaId={id}
          title={d.title}
          poster={d.poster}
          date={d.date}
          totalEpisodes={r.number_of_episodes ?? null}
          seasons={r.seasons}
          latest={rel ? rel.latest : r.last_episode_to_air ? { season: r.last_episode_to_air.season_number, episode: r.last_episode_to_air.episode_number } : null}
          released={rt.released}
          releaseText={rt.releaseText}
          nextAirText={rt.nextAirText}
          initial={entry}
          signedIn={signedIn}
          returnTo={returnTo}
        />
      </Header>

      <div className="mt-8 grid gap-8 px-4 md:grid-cols-[1fr_320px] md:px-6">
        <div>
          <SectionTitle>Overview</SectionTitle>
          <p className="whitespace-pre-line leading-relaxed text-white/85">{r.overview || "No overview yet."}</p>
          {d.trailer && <Trailer youtubeId={d.trailer.key} />}
        </div>
        <aside>
          <SectionTitle>Where to watch in {REGION}</SectionTitle>
          <Providers p={d.providers} />
          {kind === "tv" && r.networks?.length ? <p className="mt-3 text-sm text-muted">Network: {r.networks.map((n) => n.name).join(", ")}</p> : null}
        </aside>
      </div>

      {signedIn && (
        <div className="mt-8 px-4 md:px-6">
          <WatchCounts kind={kind} mediaId={String(id)} />
        </div>
      )}

      {kind === "tv" && r.seasons && (
        <TvEpisodes
          id={id}
          seasons={r.seasons}
          active={seasonParam ?? entry?.season ?? r.last_episode_to_air?.season_number ?? 1}
          current={entry?.season && entry.episode ? { season: entry.season, episode: entry.episode } : null}
        />
      )}

      {social}

      {d.cast.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 px-4 text-lg font-bold md:px-6">Cast</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 md:px-6">
            {d.cast.map((c) => (
              <div key={c.id} className="w-24 shrink-0 text-center">
                <div className="mx-auto h-24 w-24 overflow-hidden rounded-full bg-panel-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {c.photo && <img src={c.photo} alt="" loading="lazy" className="h-full w-full object-cover" />}
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-medium">{c.name}</p>
                <p className="line-clamp-2 text-[11px] text-muted">{c.character}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {d.recommendations.length > 0 && <Rail title="You might also like" items={d.recommendations} showKind={false} />}
    </article>
  );
}

async function AnimeView({ id, entry, signedIn, returnTo, epsFrom, social }: { id: string; entry: WatchEntry | null; signedIn: boolean; returnTo: string; epsFrom: number | null; social: React.ReactNode }) {
  let d: Awaited<ReturnType<typeof animeDetails>>;
  try {
    d = await animeDetails(id);
  } catch (e) {
    if (e instanceof Error && /404|Not Found/i.test(e.message)) notFound();
    throw e;
  }
  const m = d.raw;
  const rel = await releaseInfo("anime", id).catch(() => null);
  const rt = releaseTexts(rel, "anime");
  const facts = [
    m.format?.replace("_", " "),
    m.season && m.seasonYear ? seasonLabel(m.season, m.seasonYear) : year(d.item.date),
    m.episodes ? `${m.episodes} episodes` : null,
    m.duration ? `${m.duration} min/ep` : null,
    m.status?.replace(/_/g, " ").toLowerCase(),
  ].filter(Boolean) as string[];

  const upcoming = m.nextAiringEpisode
    ? `Episode ${m.nextAiringEpisode.episode} airs in ${untilLabel(m.nextAiringEpisode.timeUntilAiring)}`
    : m.status === "NOT_YET_RELEASED" && d.item.date
      ? `Starts ${fmtDate(d.item.date)}`
      : null;

  return (
    <article>
      <Backdrop src={m.bannerImage} />
      <Header
        poster={d.poster}
        title={d.item.title}
        subtitle={m.title.romaji && m.title.romaji !== d.item.title ? m.title.romaji : undefined}
        facts={facts}
        score={d.item.score ?? null}
        genres={m.genres}
        upcoming={upcoming}
        upcomingHref={m.nextAiringEpisode ? `/title/anime/${id}/episode/${m.nextAiringEpisode.episode}` : null}
        extra={
          d.idMal ? (
            <Suspense fallback={null}>
              <MalBadge idMal={d.idMal} />
            </Suspense>
          ) : null
        }
      >
        <div className="mb-3 flex gap-2">
          <LogButton kind="anime" id={id} released={rt.released} releaseText={rt.releaseText} />
          <ShareButton path={`/title/anime/${id}`} text={`${d.item.title} on ReelTrack`} />
        </div>
        <TrackPanel
          kind="anime"
          mediaId={id}
          title={d.item.title}
          poster={d.poster}
          date={d.item.date ?? null}
          totalEpisodes={m.episodes}
          latest={rel ? rel.latest : m.nextAiringEpisode ? { episode: m.nextAiringEpisode.episode - 1 } : m.status === "FINISHED" && m.episodes ? { episode: m.episodes } : null}
          released={rt.released}
          releaseText={rt.releaseText}
          nextAirText={rt.nextAirText}
          initial={entry}
          signedIn={signedIn}
          returnTo={returnTo}
        />
      </Header>

      <div className="mt-8 grid gap-8 px-4 md:grid-cols-[1fr_320px] md:px-6">
        <div>
          <SectionTitle>Synopsis</SectionTitle>
          <p className="whitespace-pre-line leading-relaxed text-white/85">{d.description || "No synopsis yet."}</p>
          {d.trailer && <Trailer youtubeId={d.trailer} />}
        </div>
        <aside>
          <SectionTitle>Where to watch</SectionTitle>
          {d.streaming.length ? (
            <ul className="flex flex-wrap gap-2">
              {d.streaming.map((l) => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noreferrer" className="inline-block rounded-lg border border-line bg-panel px-3 py-1.5 text-sm hover:border-accent">
                    {l.site}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No streaming links listed yet.</p>
          )}
          {m.studios.nodes.length > 0 && <p className="mt-3 text-sm text-muted">Studio: {m.studios.nodes.map((s) => s.name).join(", ")}</p>}
        </aside>
      </div>

      {signedIn && (
        <div className="mt-8 px-4 md:px-6">
          <WatchCounts kind="anime" mediaId={String(id)} />
        </div>
      )}

      <AnimeEpisodes
        id={id}
        latest={m.nextAiringEpisode ? m.nextAiringEpisode.episode - 1 : m.status === "FINISHED" ? (m.episodes ?? 0) : 0}
        current={entry?.episode ?? null}
        from={epsFrom}
      />

      {d.related.length > 0 && <Rail title="Seasons & related" items={d.related} showKind={false} />}

      {social}

      {m.characters.nodes.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 px-4 text-lg font-bold md:px-6">Characters</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 md:px-6">
            {m.characters.nodes.map((c) => (
              <div key={c.id} className="w-24 shrink-0 text-center">
                <div className="mx-auto h-24 w-24 overflow-hidden rounded-full bg-panel-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.image.medium} alt="" loading="lazy" className="h-full w-full object-cover" />
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-medium">{c.name.full}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {d.recommendations.length > 0 && <Rail title="You might also like" items={d.recommendations} showKind={false} />}
    </article>
  );
}

// ── shared pieces ──
/** Labels for unreleased titles / upcoming episodes, from the same data the server checks. */
function releaseTexts(rel: ReleaseInfo | null, kind: MediaKind) {
  if (!rel) return { released: true, releaseText: null as string | null, nextAirText: null as string | null };
  // The header already shows the (regional) release date, so keep this short.
  const releaseText = rel.released ? null : "Not out yet";
  const n = rel.next;
  const nextAirText = n ? `${kind === "tv" && n.season ? `S${n.season} E${n.episode}` : `Ep ${n.episode}`} ${airsLabel(n.at)}` : null;
  return { released: rel.released, releaseText, nextAirText };
}

function LogButton({ kind, id, released = true, releaseText }: { kind: MediaKind; id: string; released?: boolean; releaseText?: string | null }) {
  if (!released) {
    return (
      <span
        aria-disabled="true"
        title="You can log it once it’s out"
        className="flex h-12 flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-line bg-panel px-5 font-semibold text-muted sm:flex-none sm:px-6"
      >
        <IconStar className="h-4 w-4" />
        {releaseText ?? "Not out yet"}
      </span>
    );
  }
  return (
    <Link
      href={`/log/${kind}/${id}`}
      className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 font-bold text-ink sm:flex-none sm:px-6"
    >
      <IconStar className="h-4 w-4" />
      Log &amp; rate
    </Link>
  );
}

function Backdrop({ src }: { src: string | null }) {
  return (
    <div className="relative h-44 overflow-hidden md:mx-6 md:mt-6 md:h-72 md:rounded-2xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="h-full w-full object-cover opacity-70" /> : <div className="h-full bg-gradient-to-br from-panel-2 to-ink" />}
      <div className="absolute inset-0 bg-gradient-to-t from-ink to-transparent" />
    </div>
  );
}

function Header({
  poster,
  title,
  subtitle,
  tagline,
  facts,
  score,
  genres,
  upcoming,
  upcomingHref,
  extra,
  children,
}: {
  poster: string | null;
  title: string;
  subtitle?: string;
  tagline?: string;
  facts: string[];
  score: number | null;
  genres: string[];
  upcoming: string | null;
  upcomingHref?: string | null;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="relative -mt-24 flex flex-col gap-5 px-4 md:-mt-32 md:flex-row md:px-10">
      <div className="w-32 shrink-0 overflow-hidden rounded-xl bg-panel-2 shadow-2xl ring-1 ring-line md:w-52">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {poster && <img src={poster} alt="" className="aspect-[2/3] w-full object-cover" />}
      </div>
      <div className="flex-1 md:pt-24">
        <h1 className="text-2xl font-extrabold leading-tight md:text-4xl">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        {tagline && <p className="mt-1 italic text-muted">{tagline}</p>}
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          {score ? (
            <span className="flex items-center gap-1 font-semibold text-accent-2">
              <IconStar /> {score.toFixed(1)}
            </span>
          ) : null}
          {facts.map((f, i) => (
            <span key={i} className="capitalize">
              {i > 0 || score ? "· " : ""}
              {f}
            </span>
          ))}
        </p>
        {extra}
        {genres.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {genres.map((g) => (
              <span key={g} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">
                {g}
              </span>
            ))}
          </div>
        )}
        {upcoming &&
          (upcomingHref ? (
            <Link href={upcomingHref} className="mt-3 inline-block rounded-lg bg-accent/15 px-3 py-1.5 text-sm font-medium text-accent hover:bg-accent/25">
              {upcoming} →
            </Link>
          ) : (
            <p className="mt-3 inline-block rounded-lg bg-accent/15 px-3 py-1.5 text-sm font-medium text-accent">{upcoming}</p>
          ))}
        <div className="mt-5 max-w-xl">{children}</div>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 text-lg font-bold">{children}</h2>;
}

function Trailer({ youtubeId }: { youtubeId: string }) {
  return (
    <div className="mt-6">
      <SectionTitle>Trailer</SectionTitle>
      <a
        href={`https://www.youtube.com/watch?v=${youtubeId}`}
        target="_blank"
        rel="noreferrer"
        className="group relative block aspect-video max-w-2xl overflow-hidden rounded-xl bg-panel-2"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`} alt="Trailer" loading="lazy" className="h-full w-full object-cover opacity-80 transition group-hover:opacity-100" />
        <span className="absolute inset-0 m-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent text-ink">
          <IconPlay className="h-6 w-6" />
        </span>
      </a>
    </div>
  );
}

function Providers({ p }: { p: ProviderSet | null }) {
  if (!p || (!p.flatrate && !p.rent && !p.buy)) return <p className="text-sm text-muted">Not available to stream here yet.</p>;
  const groups = [
    ["Stream", p.flatrate],
    ["Rent", p.rent],
    ["Buy", p.buy],
  ] as const;
  return (
    <div className="space-y-3">
      {groups.map(([label, list]) =>
        list?.length ? (
          <div key={label}>
            <p className="mb-1.5 text-xs uppercase tracking-widest text-muted">{label}</p>
            <div className="flex flex-wrap gap-2">
              {list.map((x) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={x.provider_name} src={img(x.logo_path, "w185")!} alt={x.provider_name} title={x.provider_name} className="h-10 w-10 rounded-lg" />
              ))}
            </div>
          </div>
        ) : null,
      )}
      {p.link && (
        <a href={p.link} target="_blank" rel="noreferrer" className="inline-block text-xs text-muted underline">
          Availability via JustWatch
        </a>
      )}
    </div>
  );
}

/** MyAnimeList score, rank and members, read live (never stored). Renders nothing without MAL_CLIENT_ID. */
async function MalBadge({ idMal }: { idMal: number }) {
  const mal = await malStats(idMal);
  if (!mal || (mal.mean === null && mal.members === null)) return null;
  return (
    <a
      href={mal.url}
      target="_blank"
      rel="noreferrer"
      title="Score from MyAnimeList"
      className="mt-2 inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-2.5 py-1 text-xs text-muted hover:border-white/30"
    >
      <span className="rounded bg-[#2e51a2] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white">MAL</span>
      {mal.mean !== null && <span className="font-semibold text-white">{mal.mean.toFixed(2)}</span>}
      {mal.rank !== null && <span>· Ranked #{mal.rank.toLocaleString("en")}</span>}
      {mal.members !== null && <span>· {compact(mal.members)} members</span>}
    </a>
  );
}
