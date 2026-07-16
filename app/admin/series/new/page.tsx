import { Suspense } from "react"
import { SeriesForm } from "@/components/admin/series-form"

export default function NewSeriesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">New Series</h1>
        <p className="text-muted-foreground">Add a new series to your catalog.</p>
      </div>

      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <Suspense fallback={<div>Loading form...</div>}>
          <SeriesForm />
        </Suspense>
      </div>
    </div>
  )
}
