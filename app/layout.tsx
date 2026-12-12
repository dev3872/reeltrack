import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE_URL } from "@/lib/seo";
import { getViewer, unreadCount } from "@/lib/social";
import { Nav } from "@/components/Nav";
import { SWRegister } from "@/components/SWRegister";
import { Attribution } from "@/components/Attribution";
import { NavProgress } from "@/components/NavProgress";
import { Suspense } from "react";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "ReelTrack", template: "%s · ReelTrack" },
  openGraph: { siteName: "ReelTrack", type: "website", images: [{ url: "/logo.png", width: 512, height: 512, alt: "ReelTrack" }] },
  twitter: { card: "summary" },
  description: "Track movies, TV series and anime — what's out, what's airing and what's coming.",
  applicationName: "ReelTrack",
  appleWebApp: { capable: true, title: "ReelTrack", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0b10",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getViewer().catch(() => null);
  const user = viewer ? { id: viewer.id, name: viewer.profile.name, picture: viewer.profile.picture, handle: viewer.profile.handle } : null;
  const unread = viewer ? await unreadCount(viewer.id).catch(() => 0) : 0;

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <Suspense fallback={null}>
          <NavProgress />
        </Suspense>
        <Nav user={user} unread={unread} />
        <main className="pb-safe mx-auto max-w-7xl">{children}</main>
        <footer className="mx-auto hidden max-w-7xl px-6 pb-8 text-xs text-muted md:block">
          <Attribution />
          <p className="mt-2">
            <a className="underline" href="/privacy">
              Privacy policy
            </a>
          </p>
        </footer>
        <SWRegister />
      </body>
    </html>
  );
}
