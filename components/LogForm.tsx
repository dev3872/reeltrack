"use client";

import Link from "next/link";
import { useState } from "react";
import type { MediaKind } from "@/lib/types";
import { VIBES, VISIBILITY_LABEL, VISIBILITIES, type Visibility } from "@/lib/social-types";
import { IconCheck } from "./Icons";
import { ShareButton } from "./ShareButton";
import { stars } from "@/lib/format";

function localDate(offsetDays = 0) {
  const d = new Date(Date.now() - offsetDays * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function LogForm(props: { kind: MediaKind; mediaId: string; title: string; poster: string | null; subtitle: string; seenBefore: boolean }) {
  const [rating, setRating] = useState<number | null>(null);
  const [day, setDay] = useState<"today" | "yesterday" | "pick">("today");
  const [picked, setPicked] = useState(localDate());
  const [vibes, setVibes] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [spoiler, setSpoiler] = useState(false);
  const [rewatch, setRewatch] = useState(props.seenBefore);
  const [visibility, setVisibility] = useState<Visibility>("everyone");
  const [state, setState] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [logId, setLogId] = useState<string | null>(null);

  const watchedAt = day === "today" ? localDate() : day === "yesterday" ? localDate(1) : picked;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("saving");
    setError(null);
    const res = await fetch("/api/logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: props.kind, mediaId: props.mediaId, title: props.title, poster: props.poster, rating, vibes, text, spoiler, rewatch, visibility, watchedAt }),
    }).catch(() => null);
    if (!res?.ok) {
      const msg = res ? ((await res.json().catch(() => ({}))) as { error?: string }).error : null;
      setError(res?.status === 401 ? "Your session expired. Sign in again." : msg || "Couldn’t save. Check your connection.");
      setState("idle");
      return;
    }
    setLogId(((await res.json()) as { id: string }).id);
    setState("done");
  }

  if (state === "done") {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center px-6 py-16 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-ink">
          <IconCheck className="h-8 w-8" />
        </span>
        <h1 className="font-display mt-4 text-2xl font-semibold">Logged to your diary</h1>
        <p className="mt-2 text-sm text-muted">
          {props.title}
          {rating ? ` · ${rating} stars` : ""}
          {vibes.length ? ` · ${vibes.join(", ")}` : ""}. Visible to {VISIBILITY_LABEL[visibility].toLowerCase()}.
        </p>
        <div className="mt-6 flex w-full flex-col gap-2">
          {logId && visibility === "everyone" && (
            <ShareButton path={`/review/${logId}`} text={`My take on ${props.title}${rating ? ` ${stars(rating)}` : ""} on ReelTrack`} label="Share your review" variant="primary" />
          )}
          {logId && (
            <Link href={`/review/${logId}`} className="flex h-12 items-center justify-center rounded-xl border border-line font-semibold">
              View your post
            </Link>
          )}
          <Link href="/" className="flex h-12 items-center justify-center rounded-xl border border-line font-semibold">
            Back to feed
          </Link>
        </div>
      </div>
    );
  }

  const chip = (on: boolean) => `h-9 rounded-full border px-3.5 text-[13px] font-semibold transition ${on ? "border-accent bg-accent text-ink" : "border-line text-white/85 hover:border-white/40"}`;

  return (
    <form onSubmit={submit} className="mx-auto max-w-xl space-y-6 px-4 py-5">
      <div className="flex items-center gap-3">
        <div className="w-14 shrink-0 overflow-hidden rounded-lg bg-panel-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {props.poster && <img src={props.poster} alt="" className="aspect-[2/3] w-full object-cover" />}
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold">{props.title}</h1>
          <p className="text-xs text-muted">{props.subtitle}</p>
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Watched</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setDay("today")} aria-pressed={day === "today"} className={chip(day === "today")}>Today</button>
          <button type="button" onClick={() => setDay("yesterday")} aria-pressed={day === "yesterday"} className={chip(day === "yesterday")}>Yesterday</button>
          <button type="button" onClick={() => setDay("pick")} aria-pressed={day === "pick"} className={chip(day === "pick")}>Pick a date</button>
          {day === "pick" && (
            <input type="date" value={picked} max={localDate()} onChange={(e) => setPicked(e.target.value)} aria-label="Date watched" className="h-9 rounded-full border border-line bg-panel px-3 text-sm [color-scheme:dark]" />
          )}
        </div>
      </fieldset>

      <fieldset>
        <div className="mb-2 flex items-baseline justify-between">
          <legend className="text-sm font-semibold">Your rating</legend>
          <span className="text-xs text-muted">{rating ? `${rating} / 5` : "Optional"}</span>
        </div>
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map((i) => {
            const full = rating !== null && rating >= i;
            const half = rating === i - 0.5;
            return (
              <button
                key={i}
                type="button"
                aria-label={`${i} star${i > 1 ? "s" : ""}`}
                onClick={() => setRating(rating === i ? i - 0.5 : rating === i - 0.5 ? null : i)}
                className="flex h-12 w-12 items-center justify-center rounded-xl bg-panel"
              >
                <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden>
                  <defs>
                    <linearGradient id={`half-${i}`}>
                      <stop offset="50%" stopColor="#ffb03b" />
                      <stop offset="50%" stopColor="transparent" />
                    </linearGradient>
                  </defs>
                  <path
                    d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1-4.5-4.2 6.1-.8L12 3Z"
                    fill={full ? "#ffb03b" : half ? `url(#half-${i})` : "none"}
                    stroke="#ffb03b"
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-muted">Tap a star again for a half star, a third time to clear.</p>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">How did it feel?</legend>
        <div className="flex flex-wrap gap-2">
          {VIBES.map((v) => {
            const on = vibes.includes(v);
            return (
              <button key={v} type="button" aria-pressed={on} onClick={() => setVibes(on ? vibes.filter((x) => x !== v) : [...vibes, v])} className={chip(on)}>
                {v}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="review" className="mb-2 block text-sm font-semibold">
          Review <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="review"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 2000))}
          rows={5}
          placeholder="What stayed with you?"
          className="w-full resize-y rounded-2xl border border-line bg-panel p-3 text-sm leading-relaxed placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <p className="mt-1 text-right text-xs text-muted">{text.length} / 2000</p>
      </div>

      <div className="divide-y divide-line overflow-hidden rounded-2xl bg-panel">
        {[
          { label: "Contains spoilers", hint: "Others see it blurred until they tap", on: spoiler, set: setSpoiler },
          { label: "Rewatch", hint: "You’ve seen this before", on: rewatch, set: setRewatch },
        ].map((t) => (
          <button key={t.label} type="button" role="switch" aria-checked={t.on} onClick={() => t.set(!t.on)} className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-left">
            <span>
              <span className="block text-sm font-semibold">{t.label}</span>
              <span className="block text-xs text-muted">{t.hint}</span>
            </span>
            <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${t.on ? "bg-accent" : "bg-white/20"}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${t.on ? "left-[22px]" : "left-0.5"}`} />
            </span>
          </button>
        ))}
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Who can see this</legend>
        <div className="flex gap-1.5 rounded-2xl bg-panel p-1">
          {VISIBILITIES.map((v) => (
            <button key={v} type="button" aria-pressed={visibility === v} onClick={() => setVisibility(v)} className={`h-10 flex-1 rounded-xl text-sm font-semibold transition ${visibility === v ? "bg-white text-ink" : "text-muted hover:text-white"}`}>
              {VISIBILITY_LABEL[v]}
            </button>
          ))}
        </div>
      </fieldset>

      {error && <p className="text-sm text-red-300">{error}</p>}

      <button type="submit" disabled={state === "saving"} className="h-12 w-full rounded-xl bg-accent font-bold text-ink disabled:opacity-60">
        {state === "saving" ? "Saving…" : "Post to diary"}
      </button>
    </form>
  );
}
