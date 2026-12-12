import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getLog, getViewer, isFollowing, listComments, SocialError } from "@/lib/social";
import { LogCard } from "@/components/LogCard";
import { Thread } from "@/components/Thread";
import { FollowButton } from "@/components/FollowButton";
import { Avatar } from "@/components/Avatar";
import Link from "next/link";
import { shareMeta, clip } from "@/lib/seo";
import { stars } from "@/lib/format";
import { ShareButton } from "@/components/ShareButton";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

async function load(id: string) {
  const viewer = await getViewer().catch(() => null);
  try {
    const log = await getLog(viewer?.id ?? null, id);
    return { viewer, log };
  } catch (e) {
    if (e instanceof SocialError && e.status === 404) return { viewer, log: null };
    throw e;
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { log } = await load((await params).id);
  // Throwing here (metadata is resolved before streaming for crawlers) gives them a real 404.
  if (!log) notFound();
  // Crawlers aren't signed in, so only public posts reach here — previews never leak private posts.
  const rating = log.rating ? ` ${stars(log.rating)}` : "";
  const body = log.text ? (log.spoiler ? "Contains spoilers — open to read." : clip(log.text, 200)) : log.vibes.join(" · ");
  return shareMeta({
    title: `${log.user.name} on ${log.title}${rating}`,
    description: body || `${log.user.name} logged ${log.title} on ReelTrack.`,
    path: `/review/${log.id}`,
    image: log.poster?.replace("/w342/", "/w500/") ?? null,
    imageWidth: 500,
    imageHeight: 750,
    type: "article",
  });
}

export default async function ReviewPage({ params }: Params) {
  const { viewer, log } = await load((await params).id);
  if (!log) notFound();
  const [comments, following] = await Promise.all([
    listComments(viewer?.id ?? null, log.id),
    viewer && !log.mine ? isFollowing(viewer.id, log.user.id) : Promise.resolve(false),
  ]);

  return (
    <div className="md:mx-auto md:max-w-2xl md:pt-6">
      <div className="flex items-center gap-3 px-4 pt-4 md:px-0">
        <Link href={`/u/${log.user.handle}`}>
          <Avatar user={log.user} size={40} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/u/${log.user.handle}`} className="block truncate font-semibold hover:underline">
            {log.user.name}
          </Link>
          <p className="truncate text-xs text-muted">@{log.user.handle}</p>
        </div>
        {log.visibility === "everyone" && (
          <ShareButton
            variant="icon"
            path={`/review/${log.id}`}
            text={`${log.mine ? "My" : `${log.user.name.split(" ")[0]}’s`} take on ${log.title}${log.rating ? ` ${stars(log.rating)}` : ""} on ReelTrack`}
          />
        )}
        {!log.mine && <FollowButton userId={log.user.id} following={following} signedIn={!!viewer} />}
      </div>
      <LogCard log={log} signedIn={!!viewer} showUser={false} />
      <Thread log={log} initial={comments} signedIn={!!viewer} viewerName={viewer?.profile.name.split(" ")[0] ?? null} />
    </div>
  );
}
