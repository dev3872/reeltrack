import Link from "next/link";
import { getViewer, listNotifications, markNotificationsRead } from "@/lib/social";
import type { NotificationView } from "@/lib/social-types";
import { SignInPrompt } from "@/components/SignInPrompt";
import { Avatar } from "@/components/Avatar";
import { ago } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Notifications" };

function line(n: NotificationView) {
  switch (n.type) {
    case "like_log":
      return `liked your post on ${n.preview ?? "a title"}`;
    case "like_comment":
      return "liked your comment";
    case "comment":
      return "commented on your post";
    case "reply":
      return "replied to your comment";
    case "follow":
      return "started following you";
  }
}

export default async function NotificationsPage() {
  const viewer = await getViewer();
  if (!viewer) return <SignInPrompt title="Notifications" text="Sign in to see likes, comments and new followers." returnTo="/notifications" />;
  const items = await listNotifications(viewer.id);
  await markNotificationsRead(viewer.id);

  return (
    <div className="pt-5 md:mx-auto md:max-w-2xl md:pt-8">
      <h1 className="font-display px-4 text-2xl font-semibold md:px-0">Notifications</h1>
      {items.length === 0 ? (
        <p className="mx-4 mt-6 rounded-2xl border border-line bg-panel p-5 text-sm text-muted md:mx-0">
          When people like or comment on your posts, or follow you, you’ll see it here.
        </p>
      ) : (
        <ul className="mt-3">
          {items.map((n) => {
            const href = n.type === "follow" ? `/u/${n.actor.handle}` : n.logId ? `/review/${n.logId}` : "#";
            return (
              <li key={n.id}>
                <Link href={href} className={`flex items-start gap-3 px-4 py-3 hover:bg-panel md:rounded-xl md:px-3 ${n.read ? "" : "bg-accent/5"}`}>
                  <Avatar user={n.actor} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug">
                      <span className="font-semibold">{n.actor.name}</span> <span className="text-white/80">{line(n)}</span>
                    </p>
                    {n.preview && n.type !== "like_log" && <p className="mt-0.5 line-clamp-2 text-sm text-muted">“{n.preview}”</p>}
                    <p className="mt-0.5 text-xs text-muted">{ago(n.createdAt)}</p>
                  </div>
                  {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" aria-label="New" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
