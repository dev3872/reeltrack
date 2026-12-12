"use client";

import Link from "next/link";
import { useRef, useState } from "react";

interface Item {
  malId: number;
  title: string;
  status: string;
  watched: number;
  score: number;
}
type Result = { added: number; updated: number; skipped: number; notFound: number; missing: string[] };

const CHUNK = 300;
const LABEL: Record<string, string> = { watching: "Watching", completed: "Completed", "on-hold": "On hold", dropped: "Dropped", "plan to watch": "Plan to watch" };
const NUMERIC: Record<string, string> = { "1": "watching", "2": "completed", "3": "on-hold", "4": "dropped", "6": "plan to watch" };

async function readText(file: File) {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (head[0] === 0x1f && head[1] === 0x8b) {
    // Gzipped export (MAL hands out .xml.gz)
    const stream = file.stream().pipeThrough(new DecompressionStream("gzip"));
    return await new Response(stream).text();
  }
  return await file.text();
}

function parse(xml: string): Item[] {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new Error("That doesn’t look like a MyAnimeList export file.");
  const get = (el: Element, tag: string) => el.getElementsByTagName(tag)[0]?.textContent?.trim() ?? "";
  const items = Array.from(doc.getElementsByTagName("anime"))
    .map((a) => {
      const raw = get(a, "my_status").toLowerCase();
      return {
        malId: Number(get(a, "series_animedb_id")),
        title: get(a, "series_title"),
        status: NUMERIC[raw] ?? raw,
        watched: Number(get(a, "my_watched_episodes")) || 0,
        score: Number(get(a, "my_score")) || 0,
      };
    })
    .filter((x) => x.malId > 0 && LABEL[x.status]);
  if (items.length === 0) throw new Error("No anime found in that file. Make sure you exported your Anime List.");
  return items;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function MalImport() {
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [fileName, setFileName] = useState("");
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function pick(f: File | undefined) {
    setError(null);
    setResult(null);
    setItems(null);
    if (!f) return;
    setFileName(f.name);
    if (f.size > 30 * 1024 * 1024) return setError("That file is too big for a MAL export.");
    try {
      setItems(parse(await readText(f)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t read that file.");
    }
  }

  async function run() {
    if (!items) return;
    setBusy(true);
    setError(null);
    setDone(0);
    const total: Result = { added: 0, updated: 0, skipped: 0, notFound: 0, missing: [] };
    try {
      for (let i = 0; i < items.length; i += CHUNK) {
        const chunk = items.slice(i, i + CHUNK);
        for (let attempt = 0; ; attempt++) {
          const res = await fetch("/api/import/mal", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: chunk, overwrite }),
          });
          const data = (await res.json().catch(() => ({}))) as Partial<Result> & { error?: string; retryAfter?: number };
          if (res.status === 503 && attempt < 4) {
            // AniList rate limit: wait and try the same chunk again.
            setNote(data.error ?? "Waiting for AniList…");
            await sleep((data.retryAfter ?? 30) * 1000);
            setNote(null);
            continue;
          }
          if (!res.ok) throw new Error(data.error ?? "Import failed. Try again.");
          total.added += data.added ?? 0;
          total.updated += data.updated ?? 0;
          total.skipped += data.skipped ?? 0;
          total.notFound += data.notFound ?? 0;
          total.missing.push(...(data.missing ?? []));
          break;
        }
        setDone(Math.min(items.length, i + CHUNK));
      }
      setResult(total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setBusy(false);
      setNote(null);
    }
  }

  const counts = items?.reduce<Record<string, number>>((m, x) => ((m[x.status] = (m[x.status] ?? 0) + 1), m), {});

  return (
    <div className="mt-4">
      <input ref={input} type="file" accept=".xml,.gz,application/xml,text/xml,application/gzip" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="flex w-full items-center justify-center rounded-xl border border-dashed border-line px-4 py-6 text-sm text-muted hover:border-white/30 hover:text-white disabled:opacity-50"
      >
        {fileName ? `Selected: ${fileName}` : "Choose your MAL export file"}
      </button>

      {error && (
        <p className="mt-3 text-sm text-red-400" role="alert">
          {error}
        </p>
      )}

      {items && counts && !result && (
        <div className="mt-4">
          <p className="font-semibold">{items.length} anime found</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {Object.entries(counts).map(([k, n]) => (
              <span key={k} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-muted">
                {LABEL[k]} {n}
              </span>
            ))}
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
            Replace titles already on my ReelTrack list
          </label>
          <button onClick={run} disabled={busy} className="mt-4 h-12 w-full rounded-xl bg-accent font-bold text-ink disabled:opacity-60">
            {busy ? `Importing… ${done} / ${items.length}` : `Import ${items.length} anime`}
          </button>
          {busy && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-panel-2" aria-hidden>
              <div className="h-full bg-accent transition-all" style={{ width: `${(done / items.length) * 100}%` }} />
            </div>
          )}
          {note && <p className="mt-2 text-xs text-accent-2">{note}</p>}
        </div>
      )}

      {result && (
        <div className="mt-4 rounded-xl bg-panel-2 p-4" role="status">
          <p className="font-semibold">Import finished</p>
          <p className="mt-1 text-sm text-muted">
            {result.added} added · {result.updated} updated · {result.skipped} already on your list
            {result.notFound ? ` · ${result.notFound} not found on AniList` : ""}
          </p>
          {result.missing.length > 0 && <p className="mt-2 text-xs text-muted">Not found: {result.missing.slice(0, 20).join(", ")}</p>}
          <Link href="/list" className="mt-3 inline-block font-semibold text-accent">
            Open my list →
          </Link>
        </div>
      )}
    </div>
  );
}
