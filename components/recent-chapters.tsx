import Link from "next/link"
import Image from "next/image"
import { Clock } from "lucide-react"
import { formatDistanceToNow } from "date-fns"
import type { RecentChapter } from "@/lib/types"

export function RecentChaptersGrid({ chapters }: { chapters: RecentChapter[] }) {
  return (
    <section className="space-y-4">
      <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground">
        Recent Chapters
      </h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {chapters.map((ch) => (
          <Link
            key={ch.id}
            href={`/series/${ch.series_slug}/chapter/${ch.chapter_number}`}
            className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all hover:border-primary/50 hover:bg-muted/30"
          >
            {/* Cover Image Container */}
            <div className="relative aspect-[2/3] w-full overflow-hidden bg-muted">
              {ch.series_cover ? (
                <Image
                  src={ch.series_cover}
                  alt={ch.series_title}
                  fill
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 16vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="grid h-full place-items-center text-xs text-muted-foreground">
                  No cover
                </div>
              )}
              {/* Gradient Overlay for bottom text */}
              <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
              
              {/* Chapter Number Badge overlaid on cover */}
              <div className="absolute bottom-2 left-2 flex items-center rounded-md bg-primary/90 px-2 py-0.5 text-xs font-bold tracking-tight text-primary-foreground backdrop-blur-sm">
                Ch. {ch.chapter_number}
              </div>
            </div>

            {/* Title & Metadata */}
            <div className="flex flex-col p-3">
              <span className="line-clamp-2 text-sm font-semibold leading-tight text-foreground group-hover:text-primary transition-colors">
                {ch.series_title}
              </span>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="size-3" />
                <span>
                  {formatDistanceToNow(new Date(ch.created_at), { addSuffix: true })}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
