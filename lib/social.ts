import "server-only";
import { ObjectId, MongoServerError, type Collection, type Filter } from "mongodb";
import { getDb } from "./mongodb";
import { auth0 } from "./auth0";
import { isKind, type MediaKind } from "./types";
import {
  VIBES,
  VISIBILITIES,
  type CommentView,
  type LogView,
  type NotificationType,
  type NotificationView,
  type PublicProfile,
  type Visibility,
} from "./social-types";

// ───────────────────────── documents ─────────────────────────
interface ProfileDoc {
  _id: string; // Auth0 sub
  handle: string;
  name: string;
  picture: string | null;
  bio: string | null;
  createdAt: Date;
  updatedAt: Date;
}
interface FollowDoc {
  follower: string;
  followee: string;
  createdAt: Date;
}
interface LogDoc {
  _id: ObjectId;
  userId: string;
  kind: MediaKind;
  mediaId: string;
  title: string;
  poster: string | null;
  rating: number | null;
  vibes: string[];
  text: string | null;
  spoiler: boolean;
  rewatch: boolean;
  visibility: Visibility;
  watchedAt: Date;
  createdAt: Date;
  likeCount: number;
  commentCount: number;
}
interface LikeDoc {
  userId: string;
  targetType: "log" | "comment";
  targetId: ObjectId;
  createdAt: Date;
}
interface CommentDoc {
  _id: ObjectId;
  logId: ObjectId;
  parentId: ObjectId | null;
  userId: string;
  text: string;
  createdAt: Date;
  likeCount: number;
}
interface NotificationDoc {
  _id: ObjectId;
  userId: string; // recipient
  actorId: string;
  type: NotificationType;
  logId: ObjectId | null;
  preview: string | null;
  createdAt: Date;
  read: boolean;
}

export class SocialError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

declare global {
  // eslint-disable-next-line no-var
  var _socialIndexes: Promise<void> | undefined;
}

async function cols() {
  const db = await getDb();
  const c = {
    profiles: db.collection<ProfileDoc>("profiles"),
    follows: db.collection<FollowDoc>("follows"),
    logs: db.collection<LogDoc>("logs"),
    likes: db.collection<LikeDoc>("likes"),
    comments: db.collection<CommentDoc>("comments"),
    notifications: db.collection<NotificationDoc>("notifications"),
  };
  if (!global._socialIndexes) {
    global._socialIndexes = Promise.all([
      c.profiles.createIndex({ handle: 1 }, { unique: true }),
      c.follows.createIndex({ follower: 1, followee: 1 }, { unique: true }),
      c.follows.createIndex({ followee: 1 }),
      c.logs.createIndex({ userId: 1, createdAt: -1 }),
      c.logs.createIndex({ userId: 1, watchedAt: -1 }),
      c.logs.createIndex({ kind: 1, mediaId: 1, createdAt: -1 }),
      c.logs.createIndex({ visibility: 1, createdAt: -1 }),
      c.likes.createIndex({ userId: 1, targetType: 1, targetId: 1 }, { unique: true }),
      c.comments.createIndex({ logId: 1, createdAt: 1 }),
      c.notifications.createIndex({ userId: 1, createdAt: -1 }),
    ])
      .then(() => undefined)
      .catch((e) => {
        global._socialIndexes = undefined;
        throw e;
      });
  }
  await global._socialIndexes;
  return c;
}

const iso = (d: Date) => d.toISOString();
export const oid = (v: string) => {
  if (!ObjectId.isValid(v) || String(new ObjectId(v)) !== v) throw new SocialError("Not found", 404);
  return new ObjectId(v);
};
const isDup = (e: unknown) => e instanceof MongoServerError && e.code === 11000;

// ───────────────────────── profiles ─────────────────────────
const profileCache = new Map<string, { p: PublicProfile; at: number }>();

function toPublic(p: ProfileDoc): PublicProfile {
  return { id: p._id, handle: p.handle, name: p.name, picture: p.picture, bio: p.bio };
}

function baseHandle(nickname?: string, email?: string) {
  let h = (nickname || email?.split("@")[0] || "user").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 15);
  if (h.length < 3) h = `${h}fan`.slice(0, 15);
  return h;
}

/** Creates the viewer's profile on first visit and keeps name/picture in sync with Auth0. */
async function ensureProfile(sub: string, u: { name?: string; nickname?: string; email?: string; picture?: string }) {
  const cached = profileCache.get(sub);
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.p;
  const { profiles } = await cols();
  const name = (u.name && !u.name.includes("@") ? u.name : u.nickname || u.name || "Movie fan").slice(0, 60);
  const picture = u.picture && /^https:\/\//.test(u.picture) ? u.picture : null;
  let doc = await profiles.findOne({ _id: sub });
  if (doc) {
    if (doc.picture !== picture) {
      await profiles.updateOne({ _id: sub }, { $set: { picture, updatedAt: new Date() } });
      doc.picture = picture;
    }
  } else {
    const base = baseHandle(u.nickname, u.email);
    for (let i = 0; i < 6 && !doc; i++) {
      const handle = i === 0 ? base : `${base}${Math.floor(100 + Math.random() * 900)}`;
      const now = new Date();
      const fresh: ProfileDoc = { _id: sub, handle, name, picture, bio: null, createdAt: now, updatedAt: now };
      try {
        await profiles.insertOne(fresh);
        doc = fresh;
      } catch (e) {
        if (!isDup(e)) throw e;
        doc = await profiles.findOne({ _id: sub }); // a parallel request may have created it
      }
    }
    if (!doc) throw new Error("Could not create profile");
  }
  const p = toPublic(doc);
  profileCache.set(sub, { p, at: Date.now() });
  return p;
}

export interface Viewer {
  id: string;
  profile: PublicProfile;
}

/** The signed-in user (with their ReelTrack profile), or null. */
export async function getViewer(): Promise<Viewer | null> {
  const session = await auth0.getSession().catch(() => null);
  const u = session?.user;
  if (!u?.sub) return null;
  const profile = await ensureProfile(u.sub, u as { name?: string; nickname?: string; email?: string; picture?: string });
  return { id: u.sub, profile };
}

export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) throw new SocialError("Sign in first", 401);
  return v;
}

async function profilesById(ids: string[]) {
  const { profiles } = await cols();
  const docs = await profiles.find({ _id: { $in: [...new Set(ids)] } }).toArray();
  const map = new Map(docs.map((d) => [d._id, toPublic(d)]));
  return (id: string): PublicProfile => map.get(id) ?? { id, handle: "deleted", name: "Deleted user", picture: null };
}

export async function getProfileByHandle(handle: string) {
  const { profiles } = await cols();
  const d = await profiles.findOne({ handle: handle.toLowerCase() });
  return d ? toPublic(d) : null;
}

export async function updateProfile(viewerId: string, input: Record<string, unknown>) {
  const { profiles } = await cols();
  const set: Partial<ProfileDoc> = { updatedAt: new Date() };
  if ("handle" in input) {
    const h = String(input.handle ?? "").trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(h)) throw new SocialError("Handle: 3–20 letters, numbers or _");
    if (await profiles.findOne({ handle: h, _id: { $ne: viewerId } })) throw new SocialError("That handle is taken");
    set.handle = h;
  }
  if ("name" in input) {
    const n = String(input.name ?? "").trim();
    if (n.length < 1 || n.length > 60) throw new SocialError("Name: 1–60 characters");
    set.name = n;
  }
  if ("bio" in input) set.bio = String(input.bio ?? "").trim().slice(0, 160) || null;
  try {
    const r = await profiles.findOneAndUpdate({ _id: viewerId }, { $set: set }, { returnDocument: "after" });
    if (!r) throw new SocialError("Profile not found", 404);
    profileCache.delete(viewerId);
    return toPublic(r);
  } catch (e) {
    if (isDup(e)) throw new SocialError("That handle is taken");
    throw e;
  }
}

// ───────────────────────── follows ─────────────────────────
export async function followingIds(viewerId: string) {
  const { follows } = await cols();
  const docs = await follows.find({ follower: viewerId }, { projection: { followee: 1 } }).limit(5000).toArray();
  return docs.map((d) => d.followee);
}

export async function isFollowing(viewerId: string, targetId: string) {
  const { follows } = await cols();
  return !!(await follows.findOne({ follower: viewerId, followee: targetId }));
}

export async function toggleFollow(viewerId: string, targetId: string) {
  if (viewerId === targetId) throw new SocialError("You can’t follow yourself");
  const { follows, profiles } = await cols();
  if (!(await profiles.findOne({ _id: targetId }))) throw new SocialError("User not found", 404);
  try {
    await follows.insertOne({ follower: viewerId, followee: targetId, createdAt: new Date() });
    await notify({ userId: targetId, actorId: viewerId, type: "follow" });
    return { following: true };
  } catch (e) {
    if (!isDup(e)) throw e;
    await follows.deleteOne({ follower: viewerId, followee: targetId });
    await unnotify({ userId: targetId, actorId: viewerId, type: "follow" });
    return { following: false };
  }
}

// ───────────────────────── logs (diary + reviews) ─────────────────────────
function canView(log: Pick<LogDoc, "userId" | "visibility">, viewerId: string | null, following: Set<string>) {
  return (
    log.visibility === "everyone" ||
    (viewerId !== null && log.userId === viewerId) ||
    (log.visibility === "followers" && following.has(log.userId))
  );
}

/** Mongo filter for logs this viewer is allowed to see. */
function visibleFilter(viewerId: string | null, following: string[]): Filter<LogDoc> {
  if (!viewerId) return { visibility: "everyone" };
  return { $or: [{ visibility: "everyone" }, { userId: viewerId }, { visibility: "followers", userId: { $in: following } }] };
}

async function hydrateLogs(docs: LogDoc[], viewerId: string | null): Promise<LogView[]> {
  if (docs.length === 0) return [];
  const { likes } = await cols();
  const who = await profilesById(docs.map((d) => d.userId));
  const liked = viewerId
    ? new Set(
        (await likes.find({ userId: viewerId, targetType: "log", targetId: { $in: docs.map((d) => d._id) } }).toArray()).map((l) =>
          String(l.targetId),
        ),
      )
    : new Set<string>();
  return docs.map((d) => ({
    id: String(d._id),
    user: who(d.userId),
    kind: d.kind,
    mediaId: d.mediaId,
    title: d.title,
    poster: d.poster,
    rating: d.rating,
    vibes: d.vibes,
    text: d.text,
    spoiler: d.spoiler,
    rewatch: d.rewatch,
    visibility: d.visibility,
    watchedAt: iso(d.watchedAt),
    createdAt: iso(d.createdAt),
    likeCount: d.likeCount,
    commentCount: d.commentCount,
    likedByMe: liked.has(String(d._id)),
    mine: viewerId === d.userId,
  }));
}

export async function createLog(viewerId: string, input: Record<string, unknown>) {
  const kind = String(input.kind ?? "");
  const mediaId = String(input.mediaId ?? "");
  if (!isKind(kind) || !/^\d{1,12}$/.test(mediaId)) throw new SocialError("Unknown title");
  const title = String(input.title ?? "").trim().slice(0, 300);
  if (!title) throw new SocialError("Title missing");
  const poster = typeof input.poster === "string" && /^https:\/\/\S+$/.test(input.poster) && input.poster.length < 500 ? input.poster : null;

  let rating: number | null = null;
  if (input.rating !== null && input.rating !== undefined && input.rating !== "") {
    const r = Number(input.rating);
    if (!Number.isFinite(r) || r < 0.5 || r > 5 || (r * 2) % 1 !== 0) throw new SocialError("Rating must be 0.5–5 in half stars");
    rating = r;
  }
  const vibes = Array.isArray(input.vibes) ? input.vibes.filter((v): v is string => (VIBES as readonly string[]).includes(String(v))) : [];
  const text = typeof input.text === "string" ? input.text.trim().slice(0, 2000) || null : null;
  const visibility = (VISIBILITIES as readonly string[]).includes(String(input.visibility)) ? (input.visibility as Visibility) : "everyone";

  let watchedAt = new Date();
  if (typeof input.watchedAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.watchedAt)) {
    const d = new Date(`${input.watchedAt}T12:00:00Z`);
    if (!Number.isNaN(d.getTime()) && d.getTime() <= Date.now() + 86_400_000 && d.getUTCFullYear() >= 1900) watchedAt = d;
  }
  const { logs } = await cols();
  const doc: LogDoc = {
    _id: new ObjectId(),
    userId: viewerId,
    kind,
    mediaId,
    title,
    poster,
    rating,
    vibes,
    text,
    spoiler: input.spoiler === true,
    rewatch: input.rewatch === true,
    visibility,
    watchedAt,
    createdAt: new Date(),
    likeCount: 0,
    commentCount: 0,
  };
  await logs.insertOne(doc);
  return String(doc._id);
}

export async function getLog(viewerId: string | null, id: string) {
  const { logs } = await cols();
  const doc = await logs.findOne({ _id: oid(id) });
  if (!doc) return null;
  const following = viewerId ? new Set(await followingIds(viewerId)) : new Set<string>();
  if (!canView(doc, viewerId, following)) return null;
  const [view] = await hydrateLogs([doc], viewerId);
  return view;
}

export async function deleteLog(viewerId: string, id: string) {
  const { logs, comments, likes, notifications } = await cols();
  const _id = oid(id);
  const doc = await logs.findOne({ _id });
  if (!doc) throw new SocialError("Not found", 404);
  if (doc.userId !== viewerId) throw new SocialError("Not allowed", 403);
  const commentIds = (await comments.find({ logId: _id }, { projection: { _id: 1 } }).toArray()).map((c) => c._id);
  await Promise.all([
    logs.deleteOne({ _id }),
    comments.deleteMany({ logId: _id }),
    likes.deleteMany({ $or: [{ targetType: "log", targetId: _id }, { targetType: "comment", targetId: { $in: commentIds } }] }),
    notifications.deleteMany({ logId: _id }),
  ]);
}

export async function feed(viewerId: string, scope: "friends" | "everyone", before?: string) {
  const { logs } = await cols();
  const following = await followingIds(viewerId);
  const filter: Filter<LogDoc> =
    scope === "friends"
      ? { userId: { $in: [...following, viewerId] }, $or: [{ visibility: { $ne: "private" } }, { userId: viewerId }] }
      : visibleFilter(viewerId, following);
  const b = before ? new Date(before) : null;
  if (b && !Number.isNaN(b.getTime())) filter.createdAt = { $lt: b };
  const docs = await logs.find(filter).sort({ createdAt: -1 }).limit(21).toArray();
  const items = await hydrateLogs(docs.slice(0, 20), viewerId);
  return { items, nextCursor: docs.length > 20 ? items[items.length - 1].createdAt : null };
}

/** Rating summary, reviews and friends' activity for one title. */
export async function titleSocial(viewerId: string | null, kind: MediaKind, mediaId: string, sort: "popular" | "friends" | "recent") {
  const { logs } = await cols();
  const following = viewerId ? await followingIds(viewerId) : [];
  const rated = await logs
    .find({ kind, mediaId, rating: { $ne: null }, visibility: { $ne: "private" } }, { projection: { rating: 1 } })
    .limit(20000)
    .toArray();
  const ratings = rated.map((d) => d.rating as number);
  const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
  const histogram = [5, 4, 3, 2, 1].map((n) => ({ stars: n, count: ratings.filter((r) => Math.ceil(r) === n).length }));

  const base: Filter<LogDoc> = { kind, mediaId, text: { $ne: null } };
  const vis = visibleFilter(viewerId, following);
  let reviewDocs: LogDoc[];
  if (sort === "friends") {
    reviewDocs = viewerId
      ? await logs
          .find({ ...base, userId: { $in: following }, $or: [{ visibility: { $ne: "private" } }] })
          .sort({ createdAt: -1 })
          .limit(20)
          .toArray()
      : [];
  } else {
    reviewDocs = await logs
      .find({ ...base, ...vis })
      .sort(sort === "popular" ? { likeCount: -1, createdAt: -1 } : { createdAt: -1 })
      .limit(20)
      .toArray();
  }

  const friendDocs = viewerId
    ? await logs
        .find({ kind, mediaId, userId: { $in: following }, visibility: { $ne: "private" } })
        .sort({ createdAt: -1 })
        .limit(30)
        .toArray()
    : [];
  const seen = new Set<string>();
  const friendLatest = friendDocs.filter((d) => (seen.has(d.userId) ? false : (seen.add(d.userId), true))).slice(0, 5);
  const who = await profilesById(friendLatest.map((d) => d.userId));

  const mine = viewerId ? await logs.find({ kind, mediaId, userId: viewerId }).sort({ watchedAt: -1 }).limit(1).toArray() : [];

  return {
    summary: { avg: avg === null ? null : Math.round(avg * 10) / 10, count: ratings.length, histogram },
    reviews: await hydrateLogs(reviewDocs, viewerId),
    friends: friendLatest.map((d) => ({ user: who(d.userId), rating: d.rating })),
    myLastLog: mine[0] ? { id: String(mine[0]._id), rating: mine[0].rating, watchedAt: iso(mine[0].watchedAt) } : null,
  };
}

// ───────────────────────── likes ─────────────────────────
export async function toggleLike(viewerId: string, type: "log" | "comment", id: string) {
  const { logs, comments, likes } = await cols();
  const targetId = oid(id);
  let ownerId: string;
  let logId: ObjectId;
  let preview: string | null;
  if (type === "log") {
    const log = await logs.findOne({ _id: targetId });
    const following = new Set(await followingIds(viewerId));
    if (!log || !canView(log, viewerId, following)) throw new SocialError("Not found", 404);
    ownerId = log.userId;
    logId = log._id;
    preview = log.title;
  } else {
    const c = await comments.findOne({ _id: targetId });
    if (!c) throw new SocialError("Not found", 404);
    const log = await logs.findOne({ _id: c.logId });
    const following = new Set(await followingIds(viewerId));
    if (!log || !canView(log, viewerId, following)) throw new SocialError("Not found", 404);
    ownerId = c.userId;
    logId = log._id;
    preview = c.text.slice(0, 80);
  }
  const coll = (type === "log" ? logs : comments) as unknown as Collection<{ _id: ObjectId; likeCount: number }>;
  try {
    await likes.insertOne({ userId: viewerId, targetType: type, targetId, createdAt: new Date() });
    const r = await coll.findOneAndUpdate({ _id: targetId }, { $inc: { likeCount: 1 } }, { returnDocument: "after" });
    await notify({ userId: ownerId, actorId: viewerId, type: type === "log" ? "like_log" : "like_comment", logId, preview });
    return { liked: true, count: r?.likeCount ?? 0 };
  } catch (e) {
    if (!isDup(e)) throw e;
    await likes.deleteOne({ userId: viewerId, targetType: type, targetId });
    await unnotify({ userId: ownerId, actorId: viewerId, type: type === "log" ? "like_log" : "like_comment", logId, preview });
    const r = await coll.findOneAndUpdate({ _id: targetId, likeCount: { $gt: 0 } }, { $inc: { likeCount: -1 } }, { returnDocument: "after" });
    return { liked: false, count: r?.likeCount ?? 0 };
  }
}

// ───────────────────────── comments ─────────────────────────
export async function listComments(viewerId: string | null, logIdStr: string): Promise<CommentView[]> {
  const { logs, comments, likes } = await cols();
  const logId = oid(logIdStr);
  const log = await logs.findOne({ _id: logId });
  const following = viewerId ? new Set(await followingIds(viewerId)) : new Set<string>();
  if (!log || !canView(log, viewerId, following)) throw new SocialError("Not found", 404);
  const docs = await comments.find({ logId }).sort({ createdAt: 1 }).limit(500).toArray();
  const who = await profilesById(docs.map((d) => d.userId));
  const liked = viewerId
    ? new Set(
        (await likes.find({ userId: viewerId, targetType: "comment", targetId: { $in: docs.map((d) => d._id) } }).toArray()).map((l) =>
          String(l.targetId),
        ),
      )
    : new Set<string>();
  const view = (d: CommentDoc): CommentView => ({
    id: String(d._id),
    logId: logIdStr,
    parentId: d.parentId ? String(d.parentId) : null,
    user: who(d.userId),
    text: d.text,
    createdAt: iso(d.createdAt),
    likeCount: d.likeCount,
    likedByMe: liked.has(String(d._id)),
    mine: d.userId === viewerId,
    canDelete: viewerId !== null && (d.userId === viewerId || log.userId === viewerId),
  });
  // Top-level comments in order, each followed by its replies.
  const out: CommentView[] = [];
  for (const top of docs.filter((d) => !d.parentId)) {
    out.push(view(top));
    for (const r of docs.filter((d) => d.parentId && d.parentId.equals(top._id))) out.push(view(r));
  }
  return out;
}

export async function addComment(viewerId: string, logIdStr: string, text: string, parentIdStr?: string | null) {
  const body = text.trim().slice(0, 1000);
  if (!body) throw new SocialError("Write something first");
  const { logs, comments } = await cols();
  const logId = oid(logIdStr);
  const log = await logs.findOne({ _id: logId });
  const following = new Set(await followingIds(viewerId));
  if (!log || !canView(log, viewerId, following)) throw new SocialError("Not found", 404);

  let parentId: ObjectId | null = null;
  let parentAuthor: string | null = null;
  if (parentIdStr) {
    const parent = await comments.findOne({ _id: oid(parentIdStr), logId });
    if (!parent) throw new SocialError("That comment was deleted", 404);
    parentId = parent.parentId ?? parent._id; // replies stay one level deep
    parentAuthor = parent.userId;
  }
  const doc: CommentDoc = { _id: new ObjectId(), logId, parentId, userId: viewerId, text: body, createdAt: new Date(), likeCount: 0 };
  await comments.insertOne(doc);
  await logs.updateOne({ _id: logId }, { $inc: { commentCount: 1 } });
  await notify({ userId: log.userId, actorId: viewerId, type: "comment", logId, preview: body.slice(0, 80) });
  if (parentAuthor && parentAuthor !== log.userId) {
    await notify({ userId: parentAuthor, actorId: viewerId, type: "reply", logId, preview: body.slice(0, 80) });
  }
  return String(doc._id);
}

export async function deleteComment(viewerId: string, id: string) {
  const { logs, comments, likes } = await cols();
  const _id = oid(id);
  const c = await comments.findOne({ _id });
  if (!c) throw new SocialError("Not found", 404);
  const log = await logs.findOne({ _id: c.logId });
  if (c.userId !== viewerId && log?.userId !== viewerId) throw new SocialError("Not allowed", 403);
  const ids = [_id, ...(await comments.find({ parentId: _id }, { projection: { _id: 1 } }).toArray()).map((r) => r._id)];
  const r = await comments.deleteMany({ _id: { $in: ids } });
  await likes.deleteMany({ targetType: "comment", targetId: { $in: ids } });
  if (log) await logs.updateOne({ _id: log._id }, { $inc: { commentCount: -r.deletedCount } });
}

// ───────────────────────── notifications ─────────────────────────
/** Matches the notification a like/follow created, so undoing the action can remove it. */
function sameAction(n: { userId: string; actorId: string; type: NotificationType; logId?: ObjectId; preview?: string | null }): Filter<NotificationDoc> {
  return {
    userId: n.userId,
    actorId: n.actorId,
    type: n.type,
    ...(n.logId ? { logId: n.logId } : {}),
    ...(n.type === "like_comment" ? { preview: n.preview ?? null } : {}),
  };
}

async function unnotify(n: { userId: string; actorId: string; type: NotificationType; logId?: ObjectId; preview?: string | null }) {
  const { notifications } = await cols();
  await notifications.deleteMany(sameAction(n));
}

async function notify(n: { userId: string; actorId: string; type: NotificationType; logId?: ObjectId; preview?: string | null }) {
  if (n.userId === n.actorId) return;
  const { notifications } = await cols();
  // Liking/following again shouldn't stack duplicate notifications.
  if (n.type === "like_log" || n.type === "like_comment" || n.type === "follow") await notifications.deleteMany(sameAction(n));
  await notifications.insertOne({
    _id: new ObjectId(),
    userId: n.userId,
    actorId: n.actorId,
    type: n.type,
    logId: n.logId ?? null,
    preview: n.preview ?? null,
    createdAt: new Date(),
    read: false,
  });
}

export async function unreadCount(viewerId: string) {
  const { notifications } = await cols();
  return notifications.countDocuments({ userId: viewerId, read: false }, { limit: 99 });
}

export async function listNotifications(viewerId: string): Promise<NotificationView[]> {
  const { notifications } = await cols();
  const docs = await notifications.find({ userId: viewerId }).sort({ createdAt: -1 }).limit(60).toArray();
  const who = await profilesById(docs.map((d) => d.actorId));
  return docs.map((d) => ({
    id: String(d._id),
    type: d.type,
    actor: who(d.actorId),
    logId: d.logId ? String(d.logId) : null,
    preview: d.preview,
    createdAt: iso(d.createdAt),
    read: d.read,
  }));
}

export async function markNotificationsRead(viewerId: string) {
  const { notifications } = await cols();
  await notifications.updateMany({ userId: viewerId, read: false }, { $set: { read: true } });
}

// ───────────────────────── profile page ─────────────────────────
export async function profilePage(viewerId: string | null, profileId: string) {
  const { logs, follows } = await cols();
  const following = viewerId ? await followingIds(viewerId) : [];
  const vis: Filter<LogDoc> = { userId: profileId, ...visibleFilter(viewerId, following) };
  const since = new Date(Date.now() - 83 * 86_400_000);
  since.setUTCHours(0, 0, 0, 0);

  const library = (await getDb()).collection<{ userId: string; kind: MediaKind; mediaId: string; status: string; episode?: number | null }>("watchlist");
  const [followers, followingCount, iFollow, diaryDocs, favDocs, recent, all, lib] = await Promise.all([
    follows.countDocuments({ followee: profileId }),
    follows.countDocuments({ follower: profileId }),
    viewerId && viewerId !== profileId ? isFollowing(viewerId, profileId) : Promise.resolve(false),
    logs.find(vis).sort({ watchedAt: -1, createdAt: -1 }).limit(60).toArray(),
    logs.find({ ...vis, rating: { $ne: null } }).sort({ rating: -1, watchedAt: -1 }).limit(40).toArray(),
    logs.find({ ...vis, watchedAt: { $gte: since } }, { projection: { watchedAt: 1 } }).limit(5000).toArray(),
    logs.find(vis, { projection: { kind: 1, mediaId: 1 } }).limit(20000).toArray(),
    library.find({ userId: profileId }, { projection: { kind: 1, mediaId: 1, status: 1, episode: 1 } }).limit(20000).toArray(),
  ]);
  const perDayCount = new Map<string, number>();
  for (const r of recent) {
    const k = r.watchedAt.toISOString().slice(0, 10);
    perDayCount.set(k, (perDayCount.get(k) ?? 0) + 1);
  }
  const kinds = (["anime", "movie", "tv"] as MediaKind[]).map((k) => ({ _id: k, n: all.filter((d) => d.kind === k).length }));
  // Titles = everything on their list plus anything only in the diary.
  const titleCount = new Set([...all.map((d) => `${d.kind}:${d.mediaId}`), ...lib.map((d) => `${d.kind}:${d.mediaId}`)]).size;
  const libraryStats = {
    watching: lib.filter((d) => d.status === "watching").length,
    completed: lib.filter((d) => d.status === "completed").length,
    plan: lib.filter((d) => d.status === "plan").length,
    episodes: lib.reduce((a, d) => a + (d.kind !== "movie" && typeof d.episode === "number" ? d.episode : 0), 0),
    movies: lib.filter((d) => d.kind === "movie" && d.status === "completed").length,
  };

  const favSeen = new Set<string>();
  const favourites = favDocs
    .filter((d) => {
      const k = `${d.kind}:${d.mediaId}`;
      return favSeen.has(k) ? false : (favSeen.add(k), true);
    })
    .slice(0, 4)
    .map((d) => ({ kind: d.kind, mediaId: d.mediaId, title: d.title, poster: d.poster }));

  // 12 weeks of activity, oldest first.
  const perDay = perDayCount;
  const heat = Array.from({ length: 84 }, (_, i) => {
    const d = new Date(since.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    return { date: d, n: perDay.get(d) ?? 0 };
  });
  let streak = 0;
  for (let i = heat.length - 1; i >= 0; i--) {
    if (heat[i].n > 0) streak++;
    else if (i === heat.length - 1) continue; // today not logged yet still keeps the streak
    else break;
  }
  const total = kinds.reduce((a, k) => a + k.n, 0);

  return {
    followers,
    following: followingCount,
    isFollowing: iFollow,
    titlesWatched: titleCount,
    library: libraryStats,
    diary: await hydrateLogs(diaryDocs, viewerId),
    favourites,
    heat,
    streak,
    kinds: (["anime", "movie", "tv"] as MediaKind[]).map((k) => {
      const n = kinds.find((x) => x._id === k)?.n ?? 0;
      return { kind: k, n, pct: total ? Math.round((n / total) * 100) : 0 };
    }),
  };
}

// ───────────────────────── discovery helpers ─────────────────────────
export async function trendingWithFriends(viewerId: string) {
  const following = await followingIds(viewerId);
  if (following.length === 0) return [];
  const { logs } = await cols();
  const recent = await logs
    .find({ userId: { $in: following }, visibility: { $ne: "private" }, createdAt: { $gte: new Date(Date.now() - 14 * 86_400_000) } })
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();
  const groups = new Map<string, { kind: MediaKind; mediaId: string; title: string; poster: string | null; users: string[]; n: number }>();
  for (const d of recent) {
    const key = `${d.kind}:${d.mediaId}`;
    const g = groups.get(key) ?? { kind: d.kind, mediaId: d.mediaId, title: d.title, poster: d.poster, users: [], n: 0 };
    g.n++;
    if (!g.users.includes(d.userId)) g.users.push(d.userId);
    groups.set(key, g);
  }
  const rows = [...groups.values()].sort((a, b) => b.users.length - a.users.length || b.n - a.n).slice(0, 12);
  const who = await profilesById(rows.flatMap((r) => r.users.slice(0, 2)));
  return rows.map((r) => ({
    kind: r.kind,
    id: r.mediaId,
    title: r.title,
    poster: r.poster,
    badge: null,
    friends: r.users.slice(0, 2).map((u) => who(u).name.split(" ")[0]).join(", ") + (r.users.length > 2 ? ` +${r.users.length - 2}` : ""),
  }));
}

/** People with recent public activity whom the viewer doesn't follow yet. */
export async function suggestedPeople(viewerId: string) {
  const following = new Set(await followingIds(viewerId));
  const { logs } = await cols();
  const recent = await logs
    .find({ visibility: "everyone", userId: { $nin: [...following, viewerId] } }, { projection: { userId: 1, title: 1 } })
    .sort({ createdAt: -1 })
    .limit(300)
    .toArray();
  const byUser = new Map<string, { _id: string; last: string; n: number }>();
  for (const d of recent) {
    const u = byUser.get(d.userId) ?? { _id: d.userId, last: d.title, n: 0 };
    u.n++;
    byUser.set(d.userId, u);
  }
  const rows = [...byUser.values()].sort((a, b) => b.n - a.n).slice(0, 6);
  const who = await profilesById(rows.map((r) => r._id));
  return rows.map((r) => ({ user: who(r._id), last: r.last, logs: r.n }));
}
