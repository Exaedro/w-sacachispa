import { listSeries, getRecentChapters } from "@/lib/services/series"
import type { Series, RecentChapter } from "@/lib/types"

export interface HomeSections {
  featured: Series[]
  recentChapters: RecentChapter[]
  popular: Series[]
}

export async function getHomeSections(): Promise<HomeSections> {
  const [featured, popular, recentChapters] = await Promise.all([
    listSeries({ featured: true, pageSize: 6, sort: "popular", skipCount: true }),
    listSeries({ sort: "popular", pageSize: 12, skipCount: true }),
    getRecentChapters(6),
  ])
  return {
    featured: featured.items,
    popular: popular.items,
    recentChapters,
  }
}
