import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { getSeriesBySlug } from "@/lib/services/series"
import { ChapterReader } from "@/components/chapter-reader"
import { CommentSection } from "@/components/comments/comment-section"

export const revalidate = 60

interface Props {
  params: Promise<{ slug: string; number: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, number } = await params
  const series = await getSeriesBySlug(slug)
  if (!series) return { title: "Chapter not found" }

  const sorted = [...series.chapters].sort((a, b) => a.chapter_number - b.chapter_number)
  const chapter = sorted.find((c) => String(c.chapter_number) === String(Number(number)))
  
  if (!chapter) return { title: "Chapter not found" }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://sacachispa.site"
  const ogImageUrl = `${siteUrl}/api/og/chapter/${chapter.id}`

  return {
    title: `${series.title} — Chapter ${number}`,
    description: `Read ${series.title} chapter ${number} online for free.`,
    alternates: { canonical: `/series/${slug}/chapter/${number}` },
    openGraph: {
      title: `${series.title} - Chapter ${number}`,
      description: `Read ${series.title} chapter ${number} online for free.`,
      url: `${siteUrl}/series/${slug}/chapter/${number}`,
      siteName: "Sacachispa",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${series.title} Chapter ${number} Cover`,
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${series.title} - Chapter ${number}`,
      description: `Read ${series.title} chapter ${number} online for free.`,
      images: [ogImageUrl],
    },
  }
}

export default async function ChapterPage({ params }: Props) {
  const { slug, number } = await params
  const series = await getSeriesBySlug(slug)
  if (!series) notFound()

  const sorted = [...series.chapters].sort((a, b) => a.chapter_number - b.chapter_number)
  const idx = sorted.findIndex((c) => String(c.chapter_number) === String(Number(number)))
  if (idx === -1) notFound()

  const chapter = sorted[idx]
  const prev = idx > 0 ? sorted[idx - 1].chapter_number : null
  const next = idx < sorted.length - 1 ? sorted[idx + 1].chapter_number : null

  return (
    <div className="flex flex-col gap-8 pb-12">
      <ChapterReader
        slug={series.slug}
        seriesId={series.id}
        seriesTitle={series.title}
        chapter={chapter}
        prev={prev}
        next={next}
      />
      <div className="mx-auto w-full max-w-5xl px-4">
        <CommentSection chapterId={chapter.id} />
      </div>
    </div>
  )
}
