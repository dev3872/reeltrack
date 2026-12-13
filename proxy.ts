import { auth0 } from "./lib/auth0";

// Next.js 16 "proxy" (formerly middleware): mounts the Auth0 routes and keeps sessions rolling.
export async function proxy(request: Request) {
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
