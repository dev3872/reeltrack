import { auth0 } from "./lib/auth0";
import { isCrawler } from "./lib/bots";
import { clientIp, retryAfter } from "./lib/rateLimit";

// Pages a crawler may still fetch (robots.txt is outside this proxy's matcher).
const OPEN_TO_CRAWLERS = new Set(["/", "/privacy"]);

// Next.js 16 "proxy" (formerly middleware): mounts the Auth0 routes and keeps sessions rolling.
export async function proxy(request: Request) {
  const ua = request.headers.get("user-agent");
  const { pathname } = new URL(request.url);
  const crawler = isCrawler(ua);
  // One short line per page request, so Render's logs show who is calling (temporary, for the bandwidth check).
  console.log(`[req] ${crawler ? "BLOCK" : "ok"} ${pathname} ${(ua ?? "-").slice(0, 120)}`);
  // Calendar feeds and API calls come from apps with their own user agents, so they are never blocked here.
  const feedOrApi = pathname.startsWith("/cal/") || pathname.startsWith("/api/");
  if (crawler && !feedOrApi && !OPEN_TO_CRAWLERS.has(pathname)) {
    return new Response("Not for crawlers", { status: 403, headers: { "Cache-Control": "public, max-age=86400" } });
  }
  // Per-visitor limit on page loads, for scrapers that pose as ordinary browsers.
  // Feeds, API calls and the Auth0 sign-in routes are left out so sign-in and the extension never hit it.
  if (!feedOrApi && !pathname.startsWith("/auth/")) {
    const ip = clientIp(request);
    const wait = retryAfter(ip);
    if (wait > 0) {
      console.log(`[req] LIMIT ${ip} ${pathname}`);
      return new Response("Too many page loads, please wait a minute.", {
        status: 429,
        headers: { "Retry-After": String(wait), "Content-Type": "text/plain" },
      });
    }
  }
  return await auth0.middleware(request);
}

export const config = {
  matcher: [
    {
      // Everything except static assets, PWA files, Android verification, and the browser extension's
      // token-authenticated endpoints under /api/autotrack/ (they never use the Auth0 session).
      source:
        "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|sw.js|manifest.webmanifest|icons/|logo\\.svg|logo\\.png|logo-150\\.png|\\.well-known/|api/autotrack/).*)",
      // Link prefetches don't need the session refreshed; skipping them halves the work per prefetch.
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
