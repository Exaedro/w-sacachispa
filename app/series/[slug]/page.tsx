import { notFound } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import type { Metadata } from "next"
import { Star } from "lucide-react"
import { getSeriesBySlug, getRelatedSeries, incrementViewCount } from "@/lib/services/series"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ChapterList } from "@/components/chapter-list"
import { SeriesActions } from "@/components/series-actions"
import { SeriesCard } from "@/components/series-card"
import { CommentSection } from "@/components/comments/comment-section"

export const revalidate = 60

const CHAPTERS_PER_PAGE = 6;

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const series = await getSeriesBySlug(slug)
  if (!series) return { title: "Series not found" }
  const description = series.description?.slice(0, 160) || `Read ${series.title} online.`
  return {
    title: series.title,
    description,
    openGraph: {
      title: series.title,
      description,
      type: "book",
      images: series.cover_image_url ? [{ url: series.cover_image_url }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: series.title,
      description,
      images: series.cover_image_url ? [series.cover_image_url] : undefined,
    },
    alternates: { canonical: `/series/${series.slug}` },
  }
}

function AltNamesDisplay({ altNames }: { altNames: { es: string[]; ja: string[]; en: string[] } | null }) {
  if (!altNames) return null
  const allNames = [
    ...(altNames.en || []).map(n => ({ lang: "EN", name: n })),
    ...(altNames.es || []).map(n => ({ lang: "ES", name: n })),
    ...(altNames.ja || []).map(n => ({ lang: "JA", name: n })),
  ].filter(n => n.name.trim())
  if (allNames.length === 0) return null

  return (
    <div className="flex flex-col gap-1.5 mt-2">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/70">
        Títulos alternativos:
      </h3>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground/80">
        {allNames.map((n, i) => (
          <span key={i} className="inline-flex items-center gap-1">
            <span className="text-[9px] font-bold uppercase text-muted-foreground/50 bg-muted/40 px-1.5 py-0.5 rounded">{n.lang}</span>
            <span className="italic">{n.name}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

export default async function SeriesPage({ params }: Props) {
  const { slug } = await params
  const series = await getSeriesBySlug(slug)
  if (!series) notFound()

  // Fire-and-forget view increment (don't block render).
  incrementViewCount(series.id).catch(() => {})
  const related = await getRelatedSeries(series, 6)

  const firstChapter = [...series.chapters].sort((a, b) => a.chapter_number - b.chapter_number)[0]

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: series.title,
    author: series.author ? { "@type": "Person", name: series.author } : undefined,
    image: series.cover_image_url || undefined,
    description: series.description || undefined,
    genre: series.genres,
    aggregateRating:
      series.rating > 0
        ? { "@type": "AggregateRating", ratingValue: series.rating, bestRating: 10, ratingCount: series.view_count || 1 }
        : undefined,
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="grid gap-8 md:grid-cols-[260px_1fr]">
        {/* Left column: Cover + Start Reading */}
        <div className="space-y-4">
          <div className="relative mx-auto aspect-[2/3] w-48 overflow-hidden rounded-xl border border-border md:w-full">
            {series.cover_image_url ? (
              <Image
                src={series.cover_image_url || "/placeholder.svg"}
                alt={`${series.title} cover`}
                fill
                priority
                sizes="260px"
                className="object-cover"
              />
            ) : (
              <div className="grid h-full place-items-center text-sm text-muted-foreground">No cover</div>
            )}
          </div>
          {firstChapter && (
            <Button render={<Link href={`/series/${series.slug}/chapter/${firstChapter.chapter_number}`} />} className="w-full" size="lg">
              Start Reading
            </Button>
          )}
        </div>

        {/* Right column: Info + interactions + chapters */}
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="capitalize">
                {series.type}
              </Badge>
              <Badge variant="outline" className="capitalize">
                {series.status}
              </Badge>
              {series.rating > 0 && (
                <span className="flex items-center gap-1 text-sm">
                  <Star className="size-4 fill-primary text-primary" />
                  {series.rating.toFixed(1)}
                </span>
              )}
            </div>
            <h1 className="font-heading text-3xl font-extrabold leading-tight text-balance sm:text-4xl">
              {series.title}
            </h1>

            {/* Alternative names — subtle, below title */}
            <AltNamesDisplay altNames={series.alt_names} />

            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
              {series.author && <span>Author: {series.author}</span>}
              {series.artist && <span>Artist: {series.artist}</span>}
              <span>{series.chapter_count} chapters</span>
              <span>{series.view_count.toLocaleString()} views</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {series.genres.map((g) => (
              <Link key={g} href={`/browse?genre=${encodeURIComponent(g)}`}>
                <Badge variant="secondary" className="hover:bg-primary hover:text-primary-foreground">
                  {g}
                </Badge>
              </Link>
            ))}
          </div>

          {series.description && (
            <p className="max-w-2xl leading-relaxed text-muted-foreground text-pretty">{series.description}</p>
          )}

          {/* Interactions: moved here, in the info column after description */}
          <SeriesActions seriesId={series.id} title={series.title} nextChapterNumber={firstChapter?.chapter_number} />

          <ChapterList slug={series.slug} chapters={series.chapters} itemsPerPage={CHAPTERS_PER_PAGE} />
        </div>
      </div>

      <div className="mt-16">
        <CommentSection seriesId={series.id} />
      </div>

      {related.length > 0 && (
        <section className="mt-12 space-y-4">
          <h2 className="font-heading text-xl font-bold">You might also like</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {related.map((s) => (
              <SeriesCard key={s.id} series={s} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
