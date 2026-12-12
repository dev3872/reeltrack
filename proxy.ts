import { auth0 } from "./lib/auth0";

// Next.js 16 "proxy" (formerly middleware): mounts the Auth0 routes and keeps sessions rolling.
export async function proxy(request: Request) {
  return await auth0.middleware(request);
}

export const config = {
  matcher: [
    // Everything except static assets, PWA files and Android verification.
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|sw.js|manifest.webmanifest|icons/|logo\\.svg|logo\\.png|logo-150\\.png|\\.well-known/).*)",
  ],
};
