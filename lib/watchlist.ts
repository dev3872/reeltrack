import "server-only";
import { getDb } from "./mongodb";
import { isStatus, type MediaKind, type WatchEntry, type WatchStatus } from "./types";

interface WatchDoc extends Omit<WatchEntry, "addedAt" | "updatedAt"> {
  userId: string;
  addedAt: Date;
  updatedAt: Date;
}

const col = async () => (await getDb()).collection<WatchDoc>("watchlist");

function serialize(d: WatchDoc): WatchEntry {
  // Strip _id and userId; dates as ISO so the object is safe to pass to client components.
  const { userId: _u, addedAt, updatedAt, ...rest } = d as WatchDoc & { _id?: unknown };
  delete (rest as { _id?: unknown })._id;
  return { ...rest, addedAt: addedAt.toISOString(), updatedAt: updatedAt.toISOString() };
}

export async function listEntries(userId: string, status?: WatchStatus): Promise<WatchEntry[]> {
  const c = await col();
  const docs = await c
    .find({ userId, ...(status ? { status } : {}) })
    .sort({ updatedAt: -1 })
    .limit(2000)
    .toArray();
  return docs.map(serialize);
}

export async function getEntry(userId: string, kind: MediaKind, mediaId: string): Promise<WatchEntry | null> {
  const c = await col();
  const d = await c.findOne({ userId, kind, mediaId });
  return d ? serialize(d) : null;
}

const int = (v: unknown, min: number, max: number) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null;
};
const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const httpsUrl = (v: unknown) => (typeof v === "string" && /^https:\/\/[^\s]+$/.test(v) && v.length < 500 ? v : null);
const isoDate = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

export class ValidationError extends Error {}

/** Create or update an entry. Only fields present in `input` are changed on update. */
export async function upsertEntry(userId: string, kind: MediaKind, mediaId: string, input: Record<string, unknown>) {
  const set: Partial<WatchDoc> = {};
  if ("status" in input) {
    if (!isStatus(input.status)) throw new ValidationError("Invalid status");
    set.status = input.status;
  }
  if ("title" in input) set.title = str(input.title, 300) ?? "Untitled";
  if ("poster" in input) set.poster = httpsUrl(input.poster);
  if ("date" in input) set.date = isoDate(input.date);
  if ("season" in input) set.season = int(input.season, 0, 200);
  if ("episode" in input) set.episode = int(input.episode, 0, 20000);
  if ("totalEpisodes" in input) set.totalEpisodes = int(input.totalEpisodes, 0, 20000);
  if ("rating" in input) set.rating = int(input.rating, 1, 10);
  if ("notes" in input) set.notes = str(input.notes, 2000);

  const now = new Date();
  const c = await col();
  const res = await c.findOneAndUpdate(
    { userId, kind, mediaId },
    {
      $set: { ...set, updatedAt: now },
      // userId/kind/mediaId come from the filter on insert.
      $setOnInsert: {
        addedAt: now,
        ...(set.status ? {} : { status: "plan" as WatchStatus }),
        ...(set.title ? {} : { title: "Untitled" }),
        ...("poster" in set ? {} : { poster: null }),
      },
    },
    { upsert: true, returnDocument: "after" },
  );
  if (!res) throw new Error("Upsert failed");

  // Finishing the last episode marks it completed automatically.
  if (res.totalEpisodes && res.episode && res.episode >= res.totalEpisodes && res.status === "watching") {
    await c.updateOne({ userId, kind, mediaId }, { $set: { status: "completed" } });
    res.status = "completed";
  }
  return serialize(res);
}

export async function deleteEntry(userId: string, kind: MediaKind, mediaId: string) {
  const c = await col();
  const r = await c.deleteOne({ userId, kind, mediaId });
  return r.deletedCount > 0;
}

export async function stats(userId: string) {
  const c = await col();
  const rows = await c.aggregate<{ _id: { status: WatchStatus; kind: MediaKind }; n: number }>([
    { $match: { userId } },
    { $group: { _id: { status: "$status", kind: "$kind" }, n: { $sum: 1 } } },
  ]).toArray();
  return rows;
}

export interface ImportRow {
  kind: MediaKind;
  mediaId: string;
  title: string;
  poster: string | null;
  date: string | null;
  status: WatchStatus;
  episode: number | null;
  totalEpisodes: number | null;
  rating: number | null;
}

/** Bulk add from an import. Existing entries are skipped unless `overwrite`. Returns counts. */
export async function importEntries(userId: string, rows: ImportRow[], overwrite: boolean) {
  if (rows.length === 0) return { added: 0, updated: 0, skipped: 0 };
  const c = await col();
  const existing = await c
    .find({ userId, $or: rows.map((r) => ({ kind: r.kind, mediaId: r.mediaId })) }, { projection: { kind: 1, mediaId: 1 } })
    .toArray();
  const have = new Set(existing.map((d) => `${d.kind}:${d.mediaId}`));
  const now = new Date();
  let added = 0,
    updated = 0,
    skipped = 0;
  const ops = [];
  for (const r of rows) {
    const exists = have.has(`${r.kind}:${r.mediaId}`);
    if (exists && !overwrite) {
      skipped++;
      continue;
    }
    if (exists) updated++;
    else added++;
    const set: Partial<WatchDoc> = {
      status: r.status,
      title: r.title.slice(0, 300) || "Untitled",
      poster: r.poster && /^https:\/\//.test(r.poster) ? r.poster : null,
      date: r.date,
      episode: r.episode,
      totalEpisodes: r.totalEpisodes,
      updatedAt: now,
    };
    if (r.rating) set.rating = r.rating;
    ops.push({
      updateOne: {
        filter: { userId, kind: r.kind, mediaId: r.mediaId },
        update: { $set: set, $setOnInsert: { addedAt: now } },
        upsert: true,
      },
    });
  }
  if (ops.length) await c.bulkWrite(ops, { ordered: false });
  return { added, updated, skipped };
}
