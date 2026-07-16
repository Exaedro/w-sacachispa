"use client"

import { Suspense, useEffect, useState, use } from "react"
import { api } from "@/lib/api-client"
import type { Series } from "@/lib/types"
import { SeriesForm } from "@/components/admin/series-form"
import { toast } from "sonner"

interface Props {
  params: Promise<{ id: string }>
}

export default function EditSeriesPage({ params }: Props) {
  const { id } = use(params)
  const [series, setSeries] = useState<Series | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchSeries() {
      try {
        const data = await api.getSeries(id)
        setSeries(data.series)
      } catch (err) {
        console.error(err)
        toast.error("Failed to load series")
      } finally {
        setLoading(false)
      }
    }
    fetchSeries()
  }, [id])

  if (loading) {
    return <div className="flex h-32 items-center justify-center text-muted-foreground">Loading...</div>
  }

  if (!series) {
    return <div className="text-center text-muted-foreground">Series not found.</div>
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Edit Series</h1>
        <p className="text-muted-foreground">Modify details for {series.title}.</p>
      </div>

      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <Suspense fallback={<div>Loading form...</div>}>
          <SeriesForm initialData={series} />
        </Suspense>
      </div>
    </div>
  )
}
