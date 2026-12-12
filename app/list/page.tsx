import { getUserId } from "@/lib/auth0";
import { listEntries } from "@/lib/watchlist";
import { ListView } from "@/components/ListView";
import { SignInPrompt } from "@/components/SignInPrompt";
import { airedFor } from "@/lib/progress";

export const dynamic = "force-dynamic";
export const metadata = { title: "My List" };

export default async function ListPage() {
  const userId = await getUserId();
  if (!userId) {
    return <SignInPrompt title="Your list lives here" text="Sign in to save movies, series and anime, track episodes and rate what you watch." returnTo="/list" />;
  }
  const entries = await listEntries(userId);
  const aired = await airedFor(entries).catch(() => ({}));
  return <ListView initial={entries} aired={aired} />;
}
