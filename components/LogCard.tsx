"use client";

import Link from "next/link";
import { useState } from "react";
import type { LogView } from "@/lib/social-types";
import { itemHref } from "@/lib/types";
import { ago, stars } from "@/lib/format";
import { Avatar } from "./Avatar";
import { LikeButton } from "./LikeButton";
import { IconComment } from "./Icons";
import { ShareButton } from "./ShareButton";

function verb(l: LogView) {
  if (l.rewatch) return l.text ? "rewatched and reviewed" : "rewatched";
  if (l.text) return "reviewed";
  if (l.rating) return "rated";
  return "watched";
}

/** One diary entry / review, as shown in the feed, on title pages and on profiles. */
export function LogCard({ log, signedIn, showTitle = true, showUser = true }: { log: LogView; signedIn: boolean; showTitle?: boolean; showUser?: boolean }) {
  const [revealed, setRevealed] = useState(false);
  const hidden = log.spoiler && !log.mine && !revealed;
  const thread = `/review/${log.id}`;

  return (
    <article className="border-b border-line/60 px-4 py-4 md:px-0">
      {showUser && (
        <div className="flex items-center gap-2.5">
          <Link prefetch={false} href={`/u/${log.user.handle}`} aria-label={log.user.name}>
            <Avatar user={log.user} size={36} />
          </Link>
          <p className="min-w-0 flex-1 text-sm leading-snug">
            <Link prefetch={false} href={`/u/${log.user.handle}`} className="font-semibold hover:underline">
              {log.user.name}
            </Link>{" "}
            <span className="text-muted">{verb(log)}</span>
            {!showTitle && log.rating ? <span className="ml-1.5 tracking-wide text-accent-2">{stars(log.rating)}</span> : null}
          </p>
          <Link prefetch={false} href={thread} className="shrink-0 text-xs text-muted hover:underline">
            {ago(log.createdAt)}
          </Link>
        </div>
      )}

      <div className={`flex gap-3 ${showUser ? "mt-3" : ""}`}>
        {showTitle && (
          <Link prefetch={false} href={itemHref({ kind: log.kind, id: log.mediaId })} className="w-16 shrink-0 overflow-hidden rounded-lg bg-panel-2" aria-label={log.title}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {log.poster && <img src={log.poster} alt="" loading="lazy" className="aspect-[2/3] w-full object-cover" />}
          </Link>
        )}
        <div className="min-w-0 flex-1">
          {showTitle && (
            <Link prefetch={false} href={itemHref({ kind: log.kind, id: log.mediaId })} className="font-semibold hover:underline">
              {log.title}
            </Link>
          )}
          {showTitle && log.rating ? <p className="mt-0.5 text-sm tracking-wide text-accent-2">{stars(log.rating)}</p> : null}
          {log.vibes.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {log.vibes.map((v) => (
                <span key={v} className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">
                  {v}
                </span>
              ))}
            </div>
          )}
          {log.text &&
            (hidden ? (
              <button
                onClick={() => setRevealed(true)}
                className="relative mt-2 block w-full overflow-hidden rounded-xl border border-dashed border-line text-left"
              >
                <span aria-hidden className="block select-none p-2 text-sm leading-relaxed text-white/80 blur-[6px]">
                  {log.text}
                </span>
                <span className="absolute inset-0 flex items-center justify-center bg-ink/60 text-[13px] font-semibold">Contains spoilers · Tap to show</span>
              </button>
            ) : (
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-white/85">{log.text}</p>
            ))}
        </div>
      </div>

      <div className="-ml-2.5 mt-2 flex items-center gap-1">
        <LikeButton type="log" id={log.id} liked={log.likedByMe} count={log.likeCount} signedIn={signedIn} />
        <Link prefetch={false} href={thread} className="flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold text-muted hover:text-white" aria-label="Comments">
          <IconComment />
          {log.commentCount > 0 ? log.commentCount : ""}
        </Link>
        {log.visibility === "everyone" ? (
          <ShareButton
            variant="icon"
            label="Share post"
            path={thread}
            text={`${log.mine ? "My" : `${log.user.name.split(" ")[0]}’s`} take on ${log.title}${log.rating ? ` ${stars(log.rating)}` : ""} on ReelTrack`}
          />
        ) : (
          <span className="ml-auto text-[11px] text-muted">{log.visibility === "private" ? "Only you" : "Followers only"}</span>
        )}
      </div>
    </article>
  );
}
