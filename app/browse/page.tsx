import { Suspense } from "react"
import type { Metadata } from "next"
import { BrowseClient } from "@/components/browse-client"
import { SeriesGridSkeleton } from "@/components/series-grid"

export const metadata: Metadata = {
  title: "Browse Series",
  description: "Browse and filter by genre, status and popularity.",
}

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8">
          <SeriesGridSkeleton count={18} />
        </div>
      }
    >
      <BrowseClient />
    </Suspense>
  )
}
