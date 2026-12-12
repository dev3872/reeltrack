import type { PublicProfile } from "@/lib/social-types";

const COLORS = ["#ffb03b", "#4cc9f0", "#c77dff", "#7ee0a1", "#ff8fab", "#ff6a3d"];

export function Avatar({ user, size = 36 }: { user: Pick<PublicProfile, "id" | "name" | "picture">; size?: number }) {
  const bg = COLORS[[...user.id].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const style = { width: size, height: size, fontSize: Math.round(size * 0.4) };
  return user.picture ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={user.picture} alt="" style={style} className="shrink-0 rounded-full bg-panel-2 object-cover" referrerPolicy="no-referrer" />
  ) : (
    <span style={{ ...style, background: bg }} className="flex shrink-0 items-center justify-center rounded-full font-bold text-ink" aria-hidden>
      {user.name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
