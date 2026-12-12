import Form from "next/form";
import { KindTabs, parseTab } from "@/components/KindTabs";
import { PosterCard } from "@/components/PosterCard";
import { safe } from "@/components/Rail";
import { searchMulti } from "@/lib/tmdb";
import { searchAnime } from "@/lib/anilist";
import type { MediaItem } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string; tab?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const tab = parseTab(sp.tab);

  let results: MediaItem[] = [];
  const errors: string[] = [];
  if (q) {
    const [t, a] = await Promise.all([
      tab === "anime" ? Promise.resolve({ items: [], error: null }) : safe(searchMulti(q)),
      tab === "movie" || tab === "tv" ? Promise.resolve({ items: [], error: null }) : safe(searchAnime(q)),
    ]);
    if (t.error) errors.push(t.error);
    if (a.error) errors.push(a.error);
    const tm = t.items.filter((i) => tab === "all" || i.kind === tab);
    // Interleave so both sources show near the top on "All".
    results = tab === "all" ? interleave(tm, a.items) : [...tm, ...a.items];
  }

  return (
    <div className="pt-4">
      <Form action="/search" className="px-4 md:px-6">
        {tab !== "all" && <input type="hidden" name="tab" value={tab} />}
        <input
          name="q"
          defaultValue={q}
          autoFocus={!q}
          enterKeyHint="search"
          placeholder="Search movies, TV series, anime…"
          className="w-full rounded-xl border border-line bg-panel px-4 py-3 text-base placeholder:text-muted focus:border-accent focus:outline-none"
        />
      </Form>
      <div className="mt-3">
        <KindTabs current={tab} base="/search" extra={q ? { q } : {}} />
      </div>

      {errors.length > 0 && <p className="mx-4 mt-4 text-sm text-muted md:mx-6">Some sources failed: {errors.join(" · ")}</p>}

      {q && results.length === 0 && errors.length === 0 && <p className="mx-4 mt-8 text-center text-muted md:mx-6">No results for “{q}”.</p>}

      {!q && <p className="mx-4 mt-8 text-center text-sm text-muted md:mx-6">Find anything — from this Friday’s release to a 90s classic.</p>}

      <div className="mt-5 grid grid-cols-3 gap-3 px-4 sm:grid-cols-4 md:grid-cols-5 md:gap-4 md:px-6 lg:grid-cols-6 xl:grid-cols-7">
        {results.map((it) => (
          <PosterCard key={`${it.kind}-${it.id}`} item={it} size="fill" />
        ))}
      </div>
    </div>
  );
}

function interleave<T>(a: T[], b: T[]) {
  const out: T[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]) out.push(a[i]);
    if (b[i]) out.push(b[i]);
  }
  return out;
}
