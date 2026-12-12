import "server-only";
import { randomBytes } from "node:crypto";
import { getDb } from "./mongodb";
import { listEntries } from "./watchlist";
import { nextUp } from "./tmdb";
import { animeNextAiring } from "./anilist";
import type { MediaKind } from "./types";

export type CalEvent = {
  kind: MediaKind;
  mediaId: string;
  title: string;
  poster: string | null;
  label: string;
  date?: string; // YYYY-MM-DD (day-precision, e.g. TMDB)
  at?: number; // epoch ms (exact time, e.g. AniList)
};

/** Run async jobs with a concurrency cap (keeps us well under TMDB rate limits). */
async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<(R | null)[]> {
  const out: (R | null)[] = new Array(items.length).fill(null);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]).catch(() => null);
      }
    }),
  );
  return out;
}

/** Upcoming releases / episodes for everything the user is watching, planning or has on hold. */
export async function calendarEvents(userId: string) {
  const entries = (await listEntries(userId)).filter((e) => e.status === "watching" || e.status === "plan" || e.status === "on_hold");
  const tmdbEntries = entries.filter((e) => e.kind !== "anime").slice(0, 80);
  const animeEntries = entries.filter((e) => e.kind === "anime");

  const [tmdbResults, animeMap] = await Promise.all([
    pool(tmdbEntries, 6, (e) => nextUp(e.kind as "movie" | "tv", e.mediaId)),
    animeNextAiring(animeEntries.map((e) => e.mediaId)).catch(() => new Map()),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const events: CalEvent[] = [];
  tmdbEntries.forEach((e, i) => {
    const r = tmdbResults[i];
    if (r?.date && r.date >= today) events.push({ kind: e.kind, mediaId: e.mediaId, title: e.title, poster: e.poster, date: r.date, label: r.label ?? "" });
  });
  for (const e of animeEntries) {
    const n = animeMap.get(e.mediaId);
    if (n) events.push({ kind: "anime", mediaId: e.mediaId, title: e.title, poster: e.poster, at: n.airingAt * 1000, label: `Episode ${n.episode}` });
    else if (e.date && e.date >= today) events.push({ kind: "anime", mediaId: e.mediaId, title: e.title, poster: e.poster, date: e.date, label: "Premiere" });
  }
  return { events, tracked: entries.length };
}

// ── Private calendar feed (calendar apps can't send our login cookie, so the URL carries a secret) ──
interface FeedDoc {
  _id: string; // userId
  token: string;
  createdAt: Date;
}
const feeds = async () => {
  const c = (await getDb()).collection<FeedDoc>("calendar_feeds");
  await c.createIndex({ token: 1 }, { unique: true }).catch(() => undefined);
  return c;
};

export async function feedToken(userId: string, reset = false) {
  const c = await feeds();
  if (!reset) {
    const d = await c.findOne({ _id: userId });
    if (d) return d.token;
  }
  const token = randomBytes(18).toString("base64url");
  await c.updateOne({ _id: userId }, { $set: { token, createdAt: new Date() } }, { upsert: true });
  return token;
}

export async function userForFeed(token: string) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const d = await (await feeds()).findOne({ token });
  return d?._id ?? null;
}

// ── iCalendar (RFC 5545) ──
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
function fold(line: string) {
  // Lines longer than 75 octets are folded with CRLF + space.
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function toIcs(events: CalEvent[], site: string) {
  const now = stamp(Date.now());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ReelTrack//Release calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:ReelTrack",
    "X-WR-CALDESC:New episodes and releases from your ReelTrack list",
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
  ];
  for (const e of events) {
    if (!e.at && !e.date) continue;
    const url = `${site}/title/${e.kind}/${e.mediaId}`;
    const summary = e.label ? `${e.title} · ${e.label}` : e.title;
    lines.push("BEGIN:VEVENT", `UID:${e.kind}-${e.mediaId}-${esc(e.label || "release").replace(/\s+/g, "-")}@reeltrack.space`, `DTSTAMP:${now}`);
    if (e.at) {
      lines.push(`DTSTART:${stamp(e.at)}`, "DURATION:PT30M");
    } else {
      const d = e.date!.replace(/-/g, "");
      const next = new Date(Date.parse(`${e.date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
      lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next}`, "TRANSP:TRANSPARENT");
    }
    lines.push(`SUMMARY:${esc(summary)}`, `URL:${url}`, `DESCRIPTION:${esc(`Track it on ReelTrack: ${url}`)}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
