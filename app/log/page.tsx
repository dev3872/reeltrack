import Form from "next/form";
import Link from "next/link";
import { getViewer } from "@/lib/social";
import { listEntries } from "@/lib/watchlist";
import { SignInPrompt } from "@/components/SignInPrompt";
import { IconSearch } from "@/components/Icons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Log a watch" };

export default async function LogPicker() {
  const viewer = await getViewer();
  if (!viewer) return <SignInPrompt title="Keep a watch diary" text="Sign in to rate, review and share what you watch." returnTo="/log" />;
  const entries = await listEntries(viewer.id);
  const order = { watching: 0, completed: 1, plan: 2, on_hold: 3, dropped: 4 } as const;
  const picks = entries.slice().sort((a, b) => order[a.status] - order[b.status]).slice(0, 18);

  return (
    <div className="mx-auto max-w-xl px-4 pt-5">
      <h1 className="font-display text-2xl font-semibold">What did you watch?</h1>
      <Form action="/search" className="mt-4">
        <label className="flex h-12 items-center gap-3 rounded-2xl border border-line bg-panel px-4 text-muted focus-within:border-accent">
          <IconSearch />
          <input name="q" autoFocus placeholder="Search any movie, show or anime" aria-label="Search" enterKeyHint="search" className="h-full min-w-0 flex-1 bg-transparent text-base text-white placeholder:text-muted focus:outline-none" />
        </label>
      </Form>
      <p className="mt-2 text-xs text-muted">Open any title and tap “Log &amp; rate”.</p>

      {picks.length > 0 && (
        <>
          <h2 className="mt-6 text-sm font-bold">From your list</h2>
          <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {picks.map((e) => (
              <li key={`${e.kind}-${e.mediaId}`}>
                <Link href={`/log/${e.kind}/${e.mediaId}`} className="group block">
                  <div className="aspect-[2/3] overflow-hidden rounded-xl bg-panel-2 ring-1 ring-line/60 group-hover:ring-accent">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {e.poster && <img src={e.poster} alt="" loading="lazy" className="h-full w-full object-cover" />}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs font-medium">{e.title}</p>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
