import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProfileByHandle, getViewer, profilePage } from "@/lib/social";
import { Avatar } from "@/components/Avatar";
import { FollowButton } from "@/components/FollowButton";
import { EditProfile } from "@/components/EditProfile";
import { ProfileTabs } from "@/components/ProfileTabs";
import { InstallButton } from "@/components/InstallButton";
import { itemHref } from "@/lib/types";
import { shareMeta } from "@/lib/seo";
import { ShareButton } from "@/components/ShareButton";
import AutoTrackToken from "@/components/AutoTrackToken";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const p = await getProfileByHandle((await params).handle).catch(() => null);
  if (!p) notFound();
  return shareMeta({
    title: `${p.name} (@${p.handle}) on ReelTrack`,
    description: p.bio || `See what ${p.name.split(" ")[0]} is watching — diary, ratings and reviews.`,
    path: `/u/${p.handle}`,
    image: p.picture,
    type: "profile",
  });
}

const HEAT = ["bg-panel-2", "bg-[#4a2418]", "bg-[#8a3a20]", "bg-accent"];

export default async function ProfilePage({ params }: Params) {
  const { handle } = await params;
  const [profile, viewer] = await Promise.all([getProfileByHandle(handle), getViewer().catch(() => null)]);
  if (!profile) notFound();
  const isMe = viewer?.id === profile.id;
  const data = await profilePage(viewer?.id ?? null, profile.id);
  const activeDays = data.heat.filter((h) => h.n > 0).length;

  return (
    <div className="pt-5 md:mx-auto md:max-w-2xl md:pt-8">
      <div className="flex items-center gap-4 px-4 md:px-0">
        <Avatar user={profile} size={76} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display truncate text-2xl font-bold">{profile.name}</h1>
          <p className="truncate text-sm text-muted">@{profile.handle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <ShareButton
            variant="icon"
            label="Share profile"
            path={`/u/${profile.handle}`}
            text={isMe ? "Follow my watch diary on ReelTrack" : `${profile.name}’s watch diary on ReelTrack`}
          />
          {isMe ? <EditProfile profile={profile} /> : <FollowButton userId={profile.id} following={data.isFollowing} signedIn={!!viewer} />}
        </div>
      </div>
      {profile.bio && <p className="mt-3 px-4 text-sm text-white/85 md:px-0">{profile.bio}</p>}

      <div className="mt-4 grid grid-cols-4 gap-2 px-4 md:px-0">
        {[
          [data.titlesWatched, "Titles"],
          [data.library.episodes, "Episodes"],
          [data.followers, "Followers"],
          [data.following, "Following"],
        ].map(([n, label]) => (
          <div key={label} className="rounded-2xl bg-panel px-1 py-3 text-center">
            <p className="text-lg font-bold tabular-nums">{Number(n).toLocaleString("en")}</p>
            <p className="text-xs text-muted">{label}</p>
          </div>
        ))}
      </div>

      <section className="mx-4 mt-3 rounded-2xl bg-panel p-4 md:mx-0">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-bold">Last 12 weeks</h2>
          <p className="text-xs text-muted">
            {data.streak > 1 ? `${data.streak}-day streak · ` : ""}
            {activeDays} active {activeDays === 1 ? "day" : "days"}
          </p>
        </div>
        <div className="mt-3 grid grid-flow-col grid-rows-7 gap-1" role="img" aria-label={`Watched something on ${activeDays} of the last 84 days`}>
          {data.heat.map((h) => (
            <span key={h.date} title={`${h.date}: ${h.n}`} className={`aspect-square rounded-[3px] ${HEAT[Math.min(3, h.n)]}`} />
          ))}
        </div>
      </section>

      {data.favourites.length > 0 && (
        <section className="mt-5 px-4 md:px-0">
          <h2 className="text-base font-bold">Top rated</h2>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {data.favourites.map((f) => (
              <Link key={`${f.kind}-${f.mediaId}`} href={itemHref({ kind: f.kind, id: f.mediaId })} aria-label={f.title} className="aspect-[2/3] overflow-hidden rounded-xl bg-panel-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {f.poster && <img src={f.poster} alt="" loading="lazy" className="h-full w-full object-cover" />}
              </Link>
            ))}
          </div>
        </section>
      )}

      <ProfileTabs diary={data.diary} kinds={data.kinds} library={data.library} signedIn={!!viewer} isMe={isMe} />

      {isMe && (
        <div className="mt-8 space-y-3 px-4 md:px-0">
          <Link href="/list" className="block h-12 rounded-xl border border-line text-center font-semibold leading-[3rem]">
            My list
          </Link>
          <Link href="/import" className="block h-12 rounded-xl border border-line text-center font-semibold leading-[3rem]">
            Import from MyAnimeList · Export
          </Link>
          <InstallButton />
          <AutoTrackToken />
          <a href="/auth/logout" className="block h-12 rounded-xl border border-line text-center font-semibold leading-[3rem] text-muted hover:text-white">
            Sign out
          </a>
        </div>
      )}
    </div>
  );
}
