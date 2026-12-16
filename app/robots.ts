import type { MetadataRoute } from "next";

// Personal tracker: only the landing page and the privacy policy are meant for search engines.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/$", "/privacy"], disallow: "/" }],
  };
}
