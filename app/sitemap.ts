import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://biseo-mudang.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: "2026-12-25",
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/ja`,
      lastModified: "2026-12-25",
      changeFrequency: "daily",
      priority: 0.8,
    },
  ];
}
