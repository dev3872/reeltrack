"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PublicProfile } from "@/lib/social-types";

export function EditProfile({ profile }: { profile: PublicProfile }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(profile.name);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, handle, bio }) }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      setError(res ? ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Couldn’t save" : "Couldn’t save");
      return;
    }
    const { profile: p } = (await res.json()) as { profile: PublicProfile };
    setOpen(false);
    if (p.handle !== profile.handle) router.replace(`/u/${p.handle}`);
    else router.refresh();
  }

  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="h-9 shrink-0 rounded-full border border-line px-4 text-sm font-semibold hover:border-white/40">
        Edit profile
      </button>
    );
  }

  const field = "mt-1 w-full rounded-xl border border-line bg-panel px-3 py-2.5 text-sm focus:border-accent focus:outline-none";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 md:items-center" role="dialog" aria-modal="true" aria-label="Edit profile">
      <form onSubmit={save} className="w-full max-w-md space-y-3 rounded-t-3xl border border-line bg-ink p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:rounded-3xl">
        <h2 className="font-display text-lg font-semibold">Edit profile</h2>
        <label className="block text-sm">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={field} />
        </label>
        <label className="block text-sm">
          Handle
          <div className="relative">
            <span className="absolute left-3 top-1/2 mt-0.5 -translate-y-1/2 text-muted">@</span>
            <input value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase())} maxLength={20} className={`${field} pl-7`} />
          </div>
        </label>
        <label className="block text-sm">
          Bio
          <textarea value={bio} onChange={(e) => setBio(e.target.value.slice(0, 160))} rows={2} placeholder="Anime on weekdays, thrillers on weekends" className={`${field} resize-none`} />
        </label>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={() => setOpen(false)} className="h-11 flex-1 rounded-xl border border-line font-semibold">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="h-11 flex-1 rounded-xl bg-accent font-bold text-ink disabled:opacity-60">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
