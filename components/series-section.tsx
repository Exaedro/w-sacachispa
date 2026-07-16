import Link from "next/link"
import { ChevronRight } from "lucide-react"
import type { Series } from "@/lib/types"
import { SeriesCard } from "@/components/series-card"

export function SeriesSection({
  title,
  series,
  href,
}: {
  title: string
  series: Series[]
  href?: string
}) {
  if (series.length === 0) return null
  return (
    <section className="space-y-4" aria-label={title}>
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-xl font-bold sm:text-2xl">{title}</h2>
        {href && (
          <Link
            href={href}
            className="flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            View all
            <ChevronRight className="size-4" />
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {series.slice(0, 6).map((s) => (
          <SeriesCard key={s.id} series={s} />
        ))}
      </div>
    </section>
  )
}
