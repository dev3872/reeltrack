import Form from "next/form";
import Link from "next/link";
import { KindTabs, parseTab } from "@/components/KindTabs";
import { Rail, safe } from "@/components/Rail";
import * as tmdb from "@/lib/tmdb";
import * as ani from "@/lib/anilist";
import { itemHref, type MediaItem } from "@/lib/types";
import { fmtDate } from "@/lib/format";
import { getViewer, trendingWithFriends } from "@/lib/social";
import { listEntries } from "@/lib/watchlist";
import { IconSearch } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Discover" };

type RailDef = { key: string; title: string; subtitle?: string; load: () => Promise<MediaItem[]>; showKind?: boolean };

const cur = ani.seasonOf();
const nxt = ani.nextSeason();

const RAILS: Record<"movie" | "tv" | "anime", RailDef[]> = {
  movie: [
    { key: "now", title: "In theatres now", subtitle: `Now playing in ${tmdb.REGION}`, load: tmdb.nowPlaying, showKind: false },
    { key: "upm", title: "Coming soon to theatres", subtitle: "Upcoming releases, soonest first", load: tmdb.upcomingMovies, showKind: false },
    { key: "popm", title: "Popular movies", load: () => tmdb.popular("movie"), showKind: false },
    { key: "topm", title: "All-time top rated movies", load: () => tmdb.topRated("movie"), showKind: false },
  ],
  tv: [
    { key: "air", title: "Airing this week", subtitle: "Series with new episodes in the next 7 days", load: tmdb.onTheAir, showKind: false },
    { key: "uptv", title: "Upcoming series", subtitle: "Premiering soon", load: tmdb.upcomingTv, showKind: false },
    { key: "poptv", title: "Popular series", load: () => tmdb.popular("tv"), showKind: false },
    { key: "toptv", title: "All-time top rated series", load: () => tmdb.topRated("tv"), showKind: false },
  ],
  anime: [
    { key: "aseason", title: `This season · ${ani.seasonLabel(cur.season, cur.year)}`, subtitle: "With countdowns to the next episode", load: ani.animeThisSeason, showKind: false },
    { key: "anext", title: `Next season · ${ani.seasonLabel(nxt.season, nxt.year)}`, subtitle: "Most anticipated", load: ani.animeNextSeason, showKind: false },
    { key: "aair", title: "Trending & airing now", load: ani.animeAiringNow, showKind: false },
    { key: "atop", title: "All-time top rated anime", load: ani.animeTopRated, showKind: false },
  ],
};

// Mixed "All" tab: a little of everything; each row links to its full tab.
const ALL: (RailDef & { tab: "movie" | "tv" | "anime" })[] = [
  { ...RAILS.movie[0], tab: "movie" },
  { ...RAILS.tv[0], tab: "tv" },
  { ...RAILS.anime[0], tab: "anime" },
  { ...RAILS.movie[1], tab: "movie" },
  { ...RAILS.anime[1], tab: "anime" },
  { ...RAILS.tv[1], tab: "tv" },
];

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = parseTab((await searchParams).tab);
  const viewer = await getViewer().catch(() => null);
  const [entries, friendsTrending] = viewer
    ? await Promise.all([listEntries(viewer.id).catch(() => []), trendingWithFriends(viewer.id).catch(() => [])])
    : [[], []];
  const saved = viewer ? new Set(entries.map((e) => `${e.kind}:${e.mediaId}`)) : undefined;
  const signedIn = !!viewer;
  const friendRail = friendsTrending.filter((t) => tab === "all" || t.kind === tab);
  const defs = tab === "all" ? ALL : RAILS[tab];

  const [hero, ...rows] = await Promise.all([
    tab === "anime" ? safe(ani.animeAiringNow()) : safe(tab === "all" ? tmdb.trending("week") : tmdb.popular(tab)),
    ...defs.map((d) => safe(d.load())),
  ]);

  const top = hero.items.find((i) => i.backdrop) ?? null;

  return (
    <div>
      {top && <Hero item={top} />}
      <Form action="/search" className="mx-4 mt-4 md:mx-6">
        <label className="flex h-12 items-center gap-3 rounded-2xl border border-line bg-panel px-4 text-muted focus-within:border-accent">
          <IconSearch />
          <input name="q" placeholder="Movies, shows, anime…" aria-label="Search" enterKeyHint="search" className="h-full min-w-0 flex-1 bg-transparent text-base text-white placeholder:text-muted focus:outline-none" />
          {tab !== "all" && <input type="hidden" name="tab" value={tab} />}
        </label>
      </Form>
      <div className="mt-3">
        <KindTabs current={tab} base="/discover" />
      </div>
      {friendRail.length > 0 && (
        <Rail
          title="Trending with people you follow"
          subtitle="What they watched in the last two weeks"
          items={friendRail}
          saved={saved}
          signedIn={signedIn}
          notes={Object.fromEntries(friendRail.map((t) => [`${t.kind}:${t.id}`, t.friends]))}
          showKind={tab === "all"}
        />
      )}
      {tab === "all" && <Rail title="Trending this week" items={hero.items.slice(0, 20)} error={hero.error} saved={saved} signedIn={signedIn} />}
      {defs.map((d, i) => (
        <Rail
          key={d.key}
          title={d.title}
          subtitle={d.subtitle}
          items={rows[i].items}
          error={rows[i].error}
          showKind={tab === "all" ? true : d.showKind}
          saved={saved}
          signedIn={signedIn}
          href={"tab" in d ? `/discover?tab=${d.tab}` : undefined}
        />
      ))}
    </div>
  );
}

function Hero({ item }: { item: MediaItem }) {
  return (
    <Link href={itemHref(item)} className="relative block h-[48vw] max-h-[380px] min-h-[220px] overflow-hidden md:mx-6 md:mt-6 md:rounded-2xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.backdrop!} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 md:p-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">Trending</p>
        <h1 className="mt-1 max-w-2xl text-2xl font-extrabold leading-tight md:text-4xl">{item.title}</h1>
        {item.date && <p className="mt-1 text-sm text-muted">{fmtDate(item.date)}</p>}
        {item.overview && <p className="mt-2 hidden max-w-2xl text-sm text-white/80 md:line-clamp-2 md:block">{item.overview}</p>}
      </div>
    </Link>
  );
}
