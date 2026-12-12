"use client";

import { useState } from "react";

export function FollowButton({ userId, following: initial, signedIn, small = false }: { userId: string; following: boolean; signedIn: boolean; small?: boolean }) {
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!signedIn) {
      window.location.href = `/auth/login?returnTo=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    setBusy(true);
    setFollowing(!following);
    const res = await fetch("/api/follow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) }).catch(() => null);
    if (res?.ok) setFollowing(((await res.json()) as { following: boolean }).following);
    else setFollowing(following);
    setBusy(false);
  }

  return (
    <button
      onClick={toggle}
      disabled={busy}
      aria-pressed={following}
      className={`shrink-0 rounded-full border font-semibold transition ${small ? "h-8 px-3 text-xs" : "h-9 px-4 text-sm"} ${
        following ? "border-line text-white hover:border-red-400 hover:text-red-300" : "border-white bg-white text-ink"
      }`}
    >
      {following ? "Following" : "Follow"}
    </button>
  );
}
