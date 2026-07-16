import { getHomeSections } from "@/lib/home-data"
import { HeroCarousel } from "@/components/hero-carousel"
import { SeriesSection } from "@/components/series-section"
import { RecentChaptersGrid } from "@/components/recent-chapters"
import { AlertCircle } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function HomePage() {
  const { featured, popular, recentChapters } = await getHomeSections()

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 pt-4">
      <div className="flex items-start sm:items-center gap-3 rounded-lg border border-primary/20 bg-primary/10 p-4 text-sm text-foreground">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-primary sm:mt-0" />
        <p className="leading-relaxed">
          This site is currently in development and you may experience issues while using it. If anything occurs, we invite you to report it on our{" "}
          <a href="https://discord.gg/bfXaSDzYCT" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline underline-offset-2">
            Discord
          </a>
          !
        </p>
      </div>

      {featured.length > 0 && <HeroCarousel series={featured} />}
      
      {recentChapters.length > 0 && <RecentChaptersGrid chapters={recentChapters} />}

      <SeriesSection title="Popular Series" series={popular} />
    </div>
  )
}
