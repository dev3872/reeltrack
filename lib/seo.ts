import type { Metadata } from "next";

/** Public address of the site, used for absolute links in previews. */
export const SITE_URL = (process.env.SITE_URL || "https://reeltrack.space").replace(/\/$/, "");

/**
 * Open Graph + Twitter tags so shared links unfurl as a rich card in WhatsApp, Telegram, X, Facebook, Slack…
 * Images should be absolute https JPEG/PNG; WhatsApp works best with landscape images under ~300 KB.
 */
export function shareMeta(opts: {
  title: string;
  description?: string | null;
  path: string;
  image?: string | null;
  imageWidth?: number;
  imageHeight?: number;
  type?: "website" | "article" | "video.movie" | "video.tv_show" | "video.episode" | "profile";
}): Metadata {
  const description = clip(opts.description || "Track movies, TV series and anime with friends on ReelTrack.", 200);
  const image = opts.image || `${SITE_URL}/logo.png`;
  const images = [{ url: image, ...(opts.imageWidth ? { width: opts.imageWidth, height: opts.imageHeight } : {}), alt: opts.title }];
  return {
    title: opts.title,
    description,
    alternates: { canonical: opts.path },
    openGraph: {
      title: opts.title,
      description,
      url: opts.path,
      siteName: "ReelTrack",
      type: opts.type ?? "website",
      images,
    },
    twitter: {
      card: opts.image && (opts.imageWidth ?? 0) > (opts.imageHeight ?? 0) ? "summary_large_image" : "summary",
      title: opts.title,
      description,
      images: [image],
    },
  };
}

export function clip(s: string, n: number) {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}
