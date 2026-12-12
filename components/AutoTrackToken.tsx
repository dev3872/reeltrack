"use client";
import { useEffect, useState } from "react";

/** Account-page card: create / revoke the token the ReelTrack browser extension uses. */
export default function AutoTrackToken() {
  const [info, setInfo] = useState<{ createdAt: string; lastUsedAt: string | null } | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/autotrack-token")
      .then((r) => r.json())
      .then((d) => setInfo(d.token ?? null))
      .catch(() => undefined);
  }, []);

  async function call(method: "POST" | "DELETE") {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/autotrack-token", { method });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Something went wrong");
      if (method === "POST") {
        setFresh(d.token);
        setInfo({ createdAt: new Date().toISOString(), lastUsedAt: null });
      } else {
        setFresh(null);
        setInfo(null);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-white/10 p-4 space-y-3">
      <h2 className="text-lg font-semibold">Auto-track from your browser</h2>
      <p className="text-sm opacity-70">
        The ReelTrack extension logs what you finish on Netflix, Hotstar and Prime Video. Paste this token into its
        settings.
      </p>
      {fresh ? (
        <div className="space-y-2">
          <code className="block break-all rounded bg-black/40 p-2 text-sm">{fresh}</code>
          <button className="text-sm underline" onClick={() => navigator.clipboard.writeText(fresh)}>
            Copy
          </button>
          <p className="text-xs opacity-60">You won’t see this token again. Create a new one if you lose it.</p>
        </div>
      ) : info ? (
        <p className="text-sm">
          Token active since {new Date(info.createdAt).toLocaleDateString()}
          {info.lastUsedAt ? `, last used ${new Date(info.lastUsedAt).toLocaleString()}` : ", not used yet"}.
        </p>
      ) : null}
      <div className="flex gap-3">
        <button disabled={busy} onClick={() => call("POST")} className="rounded bg-white/10 px-3 py-1.5 text-sm">
          {info ? "Create a new token" : "Create token"}
        </button>
        {info && (
          <button disabled={busy} onClick={() => call("DELETE")} className="rounded px-3 py-1.5 text-sm text-red-400">
            Revoke
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </section>
  );
}
