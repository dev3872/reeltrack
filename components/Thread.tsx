"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { CommentView, LogView } from "@/lib/social-types";
import { ago } from "@/lib/format";
import { Avatar } from "./Avatar";
import { LikeButton } from "./LikeButton";

export function Thread({ log, initial, signedIn, viewerName }: { log: LogView; initial: CommentView[]; signedIn: boolean; viewerName: string | null }) {
  const router = useRouter();
  const [comments, setComments] = useState(initial);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<CommentView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || busy) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/logs/${log.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: draft, parentId: replyTo?.id ?? null }),
    }).catch(() => null);
    if (res?.ok) {
      setComments(((await res.json()) as { comments: CommentView[] }).comments);
      setDraft("");
      setReplyTo(null);
    } else {
      const msg = res ? ((await res.json().catch(() => ({}))) as { error?: string }).error : null;
      setError(msg || "Couldn’t post. Try again.");
    }
    setBusy(false);
  }

  async function remove(c: CommentView) {
    if (!window.confirm("Delete this comment?")) return;
    const res = await fetch(`/api/comments/${c.id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) setComments((all) => all.filter((x) => x.id !== c.id && x.parentId !== c.id));
  }

  async function removePost() {
    if (!window.confirm("Delete this post and all its comments?")) return;
    const res = await fetch(`/api/logs/${log.id}`, { method: "DELETE" }).catch(() => null);
    if (res?.ok) router.push(`/u/${log.user.handle}`);
  }

  return (
    <>
      {log.mine && (
        <div className="flex justify-end px-4 md:px-0">
          <button onClick={removePost} className="h-9 text-xs text-muted hover:text-red-300">
            Delete post
          </button>
        </div>
      )}

      <h2 className="mt-2 px-4 text-sm font-bold md:px-0">
        {comments.length} {comments.length === 1 ? "comment" : "comments"}
      </h2>
      <ol className="pb-4">
        {comments.map((c) => (
          <li key={c.id} className={`flex gap-2.5 pr-4 pt-3 md:pr-0 ${c.parentId ? "pl-14 md:pl-10" : "pl-4 md:pl-0"}`}>
            <Link href={`/u/${c.user.handle}`} aria-label={c.user.name}>
              <Avatar user={c.user} size={c.parentId ? 28 : 34} />
            </Link>
            <div className="min-w-0 flex-1">
              <p className="text-[13px]">
                <Link href={`/u/${c.user.handle}`} className="font-semibold hover:underline">
                  {c.user.name}
                </Link>{" "}
                <span className="text-muted">· {ago(c.createdAt)}</span>
              </p>
              <p className="mt-0.5 whitespace-pre-line break-words text-sm leading-relaxed text-white/85">{c.text}</p>
              <div className="-ml-2 flex items-center">
                <LikeButton type="comment" id={c.id} liked={c.likedByMe} count={c.likeCount} signedIn={signedIn} small />
                {signedIn && (
                  <button
                    onClick={() => {
                      setReplyTo(c);
                      input.current?.focus();
                    }}
                    className="h-9 px-2 text-xs font-semibold text-muted hover:text-white"
                  >
                    Reply
                  </button>
                )}
                {c.canDelete && (
                  <button onClick={() => remove(c)} className="h-9 px-2 text-xs text-muted hover:text-red-300">
                    Delete
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>

      {signedIn ? (
        <form onSubmit={send} className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] border-t border-line bg-ink/95 px-3 py-2.5 backdrop-blur md:bottom-0 md:px-0">
          {replyTo && (
            <div className="mb-1.5 flex items-center justify-between px-1 text-xs text-muted">
              Replying to {replyTo.user.name}
              <button type="button" onClick={() => setReplyTo(null)} className="font-semibold text-accent">
                Cancel
              </button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <label htmlFor="comment" className="sr-only">
              Add a comment
            </label>
            <textarea
              id="comment"
              ref={input}
              rows={1}
              value={draft}
              onChange={(e) => setDraft(e.target.value.slice(0, 1000))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) send(e);
              }}
              placeholder={replyTo ? `Reply to ${replyTo.user.name}…` : `Comment as ${viewerName ?? "you"}…`}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-3xl border border-line bg-panel px-4 py-2.5 text-sm placeholder:text-muted focus:border-accent focus:outline-none"
            />
            <button type="submit" disabled={!draft.trim() || busy} className="h-11 rounded-full bg-accent px-4 text-sm font-bold text-ink disabled:bg-panel-2 disabled:text-muted">
              Post
            </button>
          </div>
          {error && <p className="mt-1 px-1 text-xs text-red-300">{error}</p>}
        </form>
      ) : (
        <div className="mx-4 mb-6 rounded-2xl border border-line bg-panel p-4 text-sm md:mx-0">
          <a href={`/auth/login?returnTo=/review/${log.id}`} className="font-semibold text-accent">
            Sign in
          </a>{" "}
          to like and join the conversation.
        </div>
      )}
    </>
  );
}
