import Image from "next/image"
import Link from "next/link"
import { Star } from "lucide-react"
import type { Series } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

const TYPE_LABEL: Record<string, string> = {
  manga: "Manga",
  manhwa: "Manhwa",
  manhua: "Manhua",
  webtoon: "Webtoon",
}

export function SeriesCard({ series, priority }: { series: Series; priority?: boolean }) {
  return (
    <Link
      href={`/series/${series.slug}`}
      className="group flex flex-col gap-2 focus:outline-none"
      aria-label={series.title}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg border border-border bg-muted">
        {series.cover_image_url ? (
          <Image
            src={series.cover_image_url || "/placeholder.svg"}
            alt={`${series.title} cover`}
            fill
            sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 200px"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            priority={priority}
          />
        ) : (
          <div className="grid h-full place-items-center text-xs text-muted-foreground">No cover</div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2">
          <span className="text-[10px] font-medium uppercase tracking-wide text-white/90">
            {TYPE_LABEL[series.type] ?? series.type}
          </span>
        </div>
        {series.rating > 0 && (
          <Badge className="absolute right-2 top-2 gap-1 bg-black/70 text-white hover:bg-black/70">
            <Star className="size-3 fill-primary text-primary" />
            {series.rating.toFixed(1)}
          </Badge>
        )}
      </div>
      <div>
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-pretty group-hover:text-primary">
          {series.title}
        </h3>
        <p className={cn("mt-0.5 text-xs capitalize text-muted-foreground")}>{series.status}</p>
      </div>
    </Link>
  )
}

export function SeriesCardSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <div className="aspect-[2/3] animate-pulse rounded-lg bg-muted" />
      <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
      <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
    </div>
  )
}
