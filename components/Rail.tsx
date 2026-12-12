import Link from "next/link";
import type { MediaItem } from "@/lib/types";
import { PosterCard } from "./PosterCard";

export function Rail({
  title,
  subtitle,
  items,
  error,
  href,
  showKind = true,
  saved,
  signedIn = false,
  notes,
}: {
  title: string;
  subtitle?: string;
  items: MediaItem[];
  error?: string | null;
  href?: string;
  showKind?: boolean;
  saved?: Set<string>; // pass to show quick-add buttons
  signedIn?: boolean;
  notes?: Record<string, string>;
}) {
  return (
    <section className="mt-8 first:mt-4">
      <div className="mb-3 flex items-end justify-between gap-4 px-4 md:px-6">
        <div>
          <h2 className="text-lg font-bold tracking-tight md:text-xl">{title}</h2>
          {subtitle && <p className="text-xs text-muted md:text-sm">{subtitle}</p>}
        </div>
        {href && (
          <Link href={href} className="shrink-0 text-sm text-accent hover:underline">
            See all
          </Link>
        )}
      </div>
      {error ? (
        <p className="mx-4 rounded-lg border border-line bg-panel px-4 py-3 text-sm text-muted md:mx-6">Couldn’t load this row: {error}</p>
      ) : items.length === 0 ? (
        <p className="mx-4 text-sm text-muted md:mx-6">Nothing here right now.</p>
      ) : (
        <div className="no-scrollbar flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 md:gap-4 md:scroll-px-6 md:px-6">
          {items.map((it) => (
            <PosterCard
              key={`${it.kind}-${it.id}`}
              item={it}
              showKind={showKind}
              saved={saved ? saved.has(`${it.kind}:${it.id}`) : undefined}
              signedIn={signedIn}
              note={notes?.[`${it.kind}:${it.id}`]}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** Run a fetcher and turn failures into an error string so one bad API doesn't break the page. */
export async function safe(p: Promise<MediaItem[]>): Promise<{ items: MediaItem[]; error: string | null }> {
  try {
    return { items: await p, error: null };
  } catch (e) {
    return { items: [], error: e instanceof Error ? e.message : "unknown error" };
  }
}
