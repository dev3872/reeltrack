import Link from "next/link";
import { getUserId } from "@/lib/auth0";
import { SignInPrompt } from "@/components/SignInPrompt";
import { MalImport } from "@/components/MalImport";

export const dynamic = "force-dynamic";
export const metadata = { title: "Import & export" };

export default async function ImportPage() {
  const userId = await getUserId();
  if (!userId) {
    return <SignInPrompt title="Bring your list over" text="Sign in to import your MyAnimeList history or download your ReelTrack list." returnTo="/import" />;
  }
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 md:pt-10">
      <Link href="/list" className="text-sm text-muted hover:text-white">
        ← My list
      </Link>
      <h1 className="mt-2 text-2xl font-extrabold">Import &amp; export</h1>

      <section className="mt-6 rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-lg font-bold">Import from MyAnimeList</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>
            On MyAnimeList, open{" "}
            <a className="text-accent underline" href="https://myanimelist.net/panel.php?go=export" target="_blank" rel="noreferrer">
              Profile → Export
            </a>
            , choose <span className="text-white">Anime List</span> and download the file.
          </li>
          <li>Pick that file below (the .xml.gz works as it is). It’s read in your browser; only titles, status, episodes and scores are sent.</li>
        </ol>
        <MalImport />
      </section>

      <section className="mt-4 rounded-2xl border border-line bg-panel p-5">
        <h2 className="text-lg font-bold">Export your list</h2>
        <p className="mt-1 text-sm text-muted">Everything on your list (movies, series and anime) as a spreadsheet: status, progress, ratings and notes.</p>
        <a href="/api/export" download className="mt-4 inline-flex h-11 items-center rounded-xl border border-line px-5 font-semibold hover:border-white/30">
          Download CSV
        </a>
      </section>
    </div>
  );
}
