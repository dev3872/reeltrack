import Link from "next/link";
import { itemHref, type MediaItem } from "@/lib/types";
import { IconStar } from "./Icons";
import { fmtDate } from "@/lib/format";
import { QuickAdd } from "./QuickAdd";

const KIND_STYLE = {
  movie: "bg-movie/90",
  tv: "bg-tv/90",
  anime: "bg-anime/90",
} as const;
const KIND_LABEL = { movie: "Movie", tv: "TV", anime: "Anime" } as const;

export function PosterCard({
  item,
  size = "md",
  showKind = true,
  saved,
  signedIn = false,
  note,
}: {
  item: MediaItem;
  size?: "md" | "fill";
  showKind?: boolean;
  saved?: boolean; // undefined = no quick-add button
  signedIn?: boolean;
  note?: string | null;
}) {
  const w = size === "md" ? "w-32 sm:w-36 md:w-40 shrink-0 snap-start" : "w-full";
  return (
    <Link prefetch={false} href={itemHref(item)} className={`${w} group block`}>
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-panel-2 ring-1 ring-line/50 transition group-hover:ring-accent/70">
        {item.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.poster} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
        ) : (
          <div className="flex h-full items-center justify-center p-3 text-center text-xs text-muted">{item.title}</div>
        )}
        {showKind && (
          <span className={`absolute left-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink ${KIND_STYLE[item.kind]}`}>
            {KIND_LABEL[item.kind]}
          </span>
        )}
        {item.score ? (
          <span className="absolute right-1.5 top-1.5 flex items-center gap-0.5 rounded-md bg-ink/80 px-1.5 py-0.5 text-[11px] font-semibold text-accent-2">
            <IconStar /> {item.score.toFixed(1)}
          </span>
        ) : null}
        {saved !== undefined && (
          <QuickAdd kind={item.kind} id={item.id} title={item.title} poster={item.poster} date={item.date} saved={saved} signedIn={signedIn} />
        )}
        {item.badge && (
          <span className="absolute bottom-1.5 left-1.5 right-12 rounded-md bg-ink/85 px-1.5 py-1 text-center text-[11px] font-medium text-white">
            {item.badge}
          </span>
        )}
      </div>
      <div className="mt-2 px-0.5">
        <p className="line-clamp-2 text-sm font-medium leading-snug">{item.title}</p>
        {note ? <p className="mt-0.5 truncate text-xs text-muted">{note}</p> : item.date && <p className="mt-0.5 text-xs text-muted">{fmtDate(item.date)}</p>}
      </div>
    </Link>
  );
}
