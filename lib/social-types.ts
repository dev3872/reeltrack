import type { MediaKind } from "./types";

/** Who can see a log/review. */
export const VISIBILITIES = ["everyone", "followers", "private"] as const;
export type Visibility = (typeof VISIBILITIES)[number];
export const VISIBILITY_LABEL: Record<Visibility, string> = {
  everyone: "Everyone",
  followers: "Followers",
  private: "Only me",
};

/** Mood tags people can add when logging a watch. */
export const VIBES = ["Loved it", "Mind-blown", "Cried", "Rewatchable", "Overhyped", "Fell asleep"] as const;

export interface PublicProfile {
  id: string; // Auth0 sub
  handle: string;
  name: string;
  picture: string | null;
  bio?: string | null;
}

/** A diary entry: a watch, optionally with a rating and review. */
export interface LogView {
  id: string;
  user: PublicProfile;
  kind: MediaKind;
  mediaId: string;
  title: string;
  poster: string | null;
  rating: number | null; // 0.5 – 5
  vibes: string[];
  text: string | null;
  spoiler: boolean;
  rewatch: boolean;
  visibility: Visibility;
  watchedAt: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  mine: boolean;
}

export interface CommentView {
  id: string;
  logId: string;
  parentId: string | null;
  user: PublicProfile;
  text: string;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  mine: boolean;
  canDelete: boolean;
}

export type NotificationType = "like_log" | "like_comment" | "comment" | "reply" | "follow";

export interface NotificationView {
  id: string;
  type: NotificationType;
  actor: PublicProfile;
  logId: string | null;
  preview: string | null;
  createdAt: string;
  read: boolean;
}
