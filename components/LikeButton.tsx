"use client";

import { useState } from "react";
import { IconHeart } from "./Icons";

export function LikeButton({
  type,
  id,
  liked: initialLiked,
  count: initialCount,
  signedIn,
  small = false,
}: {
  type: "log" | "comment";
  id: string;
  liked: boolean;
  count: number;
  signedIn: boolean;
  small?: boolean;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!signedIn) {
      window.location.href = `/auth/login?returnTo=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    if (busy) return;
    setBusy(true);
    const prev = { liked, count };
    setLiked(!liked);
    setCount(count + (liked ? -1 : 1));
    const res = await fetch("/api/likes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, id }) }).catch(() => null);
    if (res?.ok) {
      const d = (await res.json()) as { liked: boolean; count: number };
      setLiked(d.liked);
      setCount(d.count);
    } else {
      setLiked(prev.liked);
      setCount(prev.count);
    }
    setBusy(false);
  }

  return (
    <button
      onClick={toggle}
      aria-pressed={liked}
      aria-label={liked ? "Unlike" : "Like"}
      className={`flex items-center gap-1.5 rounded-lg font-semibold transition ${small ? "h-9 px-2 text-xs" : "h-10 px-2.5 text-[13px]"} ${liked ? "text-accent" : "text-muted hover:text-white"}`}
    >
      <IconHeart filled={liked} className={small ? "h-4 w-4" : "h-5 w-5"} />
      {count > 0 ? count : ""}
    </button>
  );
}
