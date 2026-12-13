import { Auth0Client } from "@auth0/nextjs-auth0/server";

// Reads AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET, AUTH0_SECRET from env.
// Routes mounted automatically by proxy.ts: /auth/login, /auth/logout, /auth/callback, /auth/profile

// Every address the app is served from. Sign-in uses whichever one the visitor is on,
// so the login cookie and the Auth0 callback always land on the same domain.
// Each of these must also be listed in Auth0 → Application → Allowed Callback/Logout URLs.
const KNOWN_BASE_URLS = ["https://reeltrack.space", "https://reeltrack-omega.vercel.app", "https://reeltrack.onrender.com"];
const DEV_BASE_URLS = process.env.NODE_ENV === "production" ? [] : ["http://localhost:3000"];
const ENV_BASE_URLS = (process.env.APP_BASE_URL || "")
  .split(",")
  .map((u) => u.trim().replace(/\/$/, ""))
  .filter((u) => /^https?:\/\//.test(u) && (process.env.NODE_ENV !== "production" || u.startsWith("https://")));

export const auth0 = new Auth0Client({
  appBaseUrl: Array.from(new Set([...KNOWN_BASE_URLS, ...DEV_BASE_URLS, ...ENV_BASE_URLS])),
  authorizationParameters: {
    scope: "openid profile email",
  },
});

/** Returns the signed-in user's Auth0 id (sub) or null. */
export async function getUserId(): Promise<string | null> {
  const session = await auth0.getSession();
  return session?.user?.sub ?? null;
}
