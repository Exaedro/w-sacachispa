import type { MetadataRoute } from "next"
import { listAllSlugs } from "@/lib/services/series"

const base = process.env.NEXT_PUBLIC_SITE_URL || "https://manga-platform.vercel.app"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let seriesUrls: MetadataRoute.Sitemap = []
  try {
    const slugs = await listAllSlugs()
    seriesUrls = slugs.map((s) => ({
      url: `${base}/series/${s.slug}`,
      lastModified: new Date(s.updated_at),
      changeFrequency: "daily" as const,
      priority: 0.8,
    }))
  } catch {
    // DB not reachable at build — return static routes only.
  }

  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/browse`, changeFrequency: "daily", priority: 0.9 },
    ...seriesUrls,
  ]
}
