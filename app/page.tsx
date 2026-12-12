import Link from "next/link";
import DiscoverPage from "./discover/page";
import { feed, followingIds, getViewer, suggestedPeople } from "@/lib/social";
import { listEntries } from "@/lib/watchlist";
import { FeedView } from "@/components/FeedView";
import { UpNext } from "@/components/UpNext";
import { Greeting } from "@/components/Greeting";
import { airedFor, entryKey } from "@/lib/progress";
import { newEpisodesLabel } from "@/lib/aired-label";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const viewer = await getViewer().catch(() => null);
  // Signed-out visitors get the Discover page as the landing page.
  if (!viewer) return <DiscoverPage searchParams={searchParams} />;

  const [entries, first, following, suggestions] = await Promise.all([
    listEntries(viewer.id),
    feed(viewer.id, "friends"),
    followingIds(viewer.id),
    suggestedPeople(viewer.id).catch(() => []),
  ]);
  const inProgress = entries.filter((e) => e.status === "watching" && e.kind !== "movie").slice(0, 24);
  const aired = await airedFor(inProgress).catch(() => ({}) as Awaited<ReturnType<typeof airedFor>>);
  // Titles with unwatched aired episodes first, then most recently touched.
  const watching = [...inProgress]
    .sort((a, b) => Number(!!newEpisodesLabel(b, aired[entryKey(b)])) - Number(!!newEpisodesLabel(a, aired[entryKey(a)])))
    .slice(0, 12);
  const firstName = viewer.profile.name.split(" ")[0];

  return (
    <div className="pt-4 md:mx-auto md:max-w-2xl md:pt-8">
      <div className="px-4 md:px-0">
        <Greeting name={firstName} />
        <p className="mt-1 text-sm text-muted">
          {watching.length} in progress · following {following.length} {following.length === 1 ? "person" : "people"}
        </p>
      </div>

      <section className="mt-5">
        <div className="flex items-baseline justify-between px-4 md:px-0">
          <h2 className="text-base font-bold">Up next</h2>
          <Link href="/list" className="text-sm text-accent hover:underline">
            My list
          </Link>
        </div>
        {watching.length > 0 ? (
          <UpNext entries={watching} aired={aired} />
        ) : (
          <p className="mx-4 mt-3 rounded-2xl border border-line bg-panel p-4 text-sm text-muted md:mx-0">
            Shows and anime you’re watching appear here with one-tap episode tracking.{" "}
            <Link href="/discover" className="text-accent hover:underline">
              Find something to watch
            </Link>
          </p>
        )}
      </section>

      <FeedView initial={first.items} initialCursor={first.nextCursor} suggestions={suggestions} />
    </div>
  );
}
