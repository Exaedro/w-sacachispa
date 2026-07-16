import type { Series } from "@/lib/types"
import { SeriesCard, SeriesCardSkeleton } from "@/components/series-card"

export function SeriesGrid({ series, priority }: { series: Series[]; priority?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {series.map((s, i) => (
        <SeriesCard key={s.id} series={s} priority={priority && i < 6} />
      ))}
    </div>
  )
}

export function SeriesGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {Array.from({ length: count }).map((_, i) => (
        <SeriesCardSkeleton key={i} />
      ))}
    </div>
  )
}
