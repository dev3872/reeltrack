import Link from "next/link";
import { episodeSlug, img, season as tmdbSeason } from "@/lib/tmdb";
import { fmtDate } from "@/lib/format";

/** Season picker + episode list for a TV series; each row opens a shareable episode page. */
export async function TvEpisodes({ id, seasons, active, current }: { id: string; seasons: { season_number: number; episode_count: number }[]; active: number; current: { season: number; episode: number } | null }) {
  const list = seasons.filter((s) => s.season_number > 0 && s.episode_count > 0).sort((a, b) => a.season_number - b.season_number);
  if (list.length === 0) return null;
  const data = await tmdbSeason(id, active).catch(() => null);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <section id="episodes" className="mt-10 px-4 md:px-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Episodes</h2>
      </div>
      {list.length > 1 && (
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {list.map((s) => (
            <Link prefetch={false}
              key={s.season_number}
              href={`/title/tv/${id}?season=${s.season_number}#episodes`}
              scroll={false}
              className={`h-9 shrink-0 rounded-full border px-4 text-sm font-semibold leading-[2.1rem] ${s.season_number === active ? "border-accent bg-accent text-ink" : "border-line text-muted hover:text-white"}`}
            >
              Season {s.season_number}
            </Link>
          ))}
        </div>
      )}
      {!data ? (
        <p className="mt-3 text-sm text-muted">Couldn’t load episodes right now.</p>
      ) : (
        <ol className="mt-3 grid gap-2 md:grid-cols-2">
          {data.episodes.map((e) => {
            const seen = current && (current.season > active || (current.season === active && current.episode >= e.episode_number));
            const future = e.air_date && e.air_date > today;
            const still = img(e.still_path, "w185");
            return (
              <li key={e.id}>
                <Link prefetch={false} href={`/title/tv/${id}/episode/${episodeSlug(active, e.episode_number)}`} className="flex items-center gap-3 rounded-2xl bg-panel p-2 pr-3 hover:bg-panel-2">
                  <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-xl bg-panel-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {still && <img src={still} alt="" loading="lazy" className="h-full w-full object-cover" />}
                    {seen && <span className="absolute right-1 top-1 rounded-md bg-accent px-1.5 text-[10px] font-bold text-ink">Seen</span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {e.episode_number}. {e.name}
                    </p>
                    <p className="text-xs text-muted">{e.air_date ? `${future ? "Airs" : "Aired"} ${fmtDate(e.air_date)}` : "Date TBA"}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

const BLOCK = 50;

/**
 * Anime episodes as numbered chips. Short shows list everything; long ones (One Piece…) are split
 * into blocks of 50 with a range picker, opening on the block with your next episode.
 */
export function AnimeEpisodes({ id, latest, current, from }: { id: string; latest: number; current: number | null; from?: number | null }) {
  if (latest < 1) return null;
  const blocks = Array.from({ length: Math.ceil(latest / BLOCK) }, (_, i) => i * BLOCK + 1);
  const nextUp = current !== null && current < latest ? current + 1 : null;
  const wanted = from && from >= 1 && from <= latest ? from : nextUp ?? latest;
  const start = Math.floor((wanted - 1) / BLOCK) * BLOCK + 1;
  const end = Math.min(latest, start + BLOCK - 1);
  const eps = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  const seenCount = current ? Math.min(current, latest) : 0;

  return (
    <section id="episodes" className="mt-10 px-4 md:px-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold">Episodes</h2>
        <p className="text-sm text-muted">
          {seenCount > 0 ? `${seenCount} of ${latest} watched` : `${latest} aired`}
        </p>
      </div>
      {blocks.length > 1 && (
        <nav aria-label="Episode ranges" className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {blocks.map((b) => {
            const e = Math.min(latest, b + BLOCK - 1);
            const active = b === start;
            const done = current !== null && current >= e;
            return (
              <Link prefetch={false}
                key={b}
                href={`/title/anime/${id}?eps=${b}#episodes`}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={`h-9 shrink-0 rounded-full border px-3.5 text-sm font-semibold leading-[2.1rem] tabular-nums ${
                  active ? "border-accent bg-accent text-ink" : done ? "border-accent/30 text-accent/80" : "border-line text-muted hover:text-white"
                }`}
              >
                {b}–{e}
              </Link>
            );
          })}
        </nav>
      )}
      <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
        {eps.map((n) => {
          const seen = current !== null && current >= n;
          const isNext = n === nextUp;
          return (
            <Link prefetch={false}
              key={n}
              href={`/title/anime/${id}/episode/${n}`}
              aria-label={`Episode ${n}${seen ? ", watched" : isNext ? ", up next" : ""}`}
              className={`flex h-11 items-center justify-center rounded-xl border text-sm font-semibold tabular-nums ${
                seen ? "border-accent/40 bg-accent/10 text-accent" : isNext ? "border-accent text-white ring-2 ring-accent/40" : "border-line bg-panel hover:border-white/30"
              }`}
            >
              {n}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
