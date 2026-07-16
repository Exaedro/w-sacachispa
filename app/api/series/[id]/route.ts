import { NextResponse } from "next/server"
import { getSeriesById, updateSeries, deleteSeries } from "@/lib/services/series"
import { seriesInputSchema } from "@/lib/validation"
import { ApiError, handleError, requireAdmin } from "@/lib/api-helpers"
import { deleteS3Objects, deleteS3Folder } from "@/lib/s3"

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const series = await getSeriesById(id)
    if (!series) throw new ApiError(404, "Series not found")
    return NextResponse.json({ series })
  } catch (err) {
    return handleError(err)
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req)
    const { id } = await params
    const body = await req.json()
    const parsed = seriesInputSchema.safeParse(body)
    if (!parsed.success) throw new ApiError(400, "Invalid input", parsed.error.flatten())
    const series = await updateSeries(id, parsed.data)
    if (!series) throw new ApiError(404, "Series not found")
    return NextResponse.json({ series })
  } catch (err) {
    return handleError(err)
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req)
    const { id } = await params
    const { ok, chapters } = await deleteSeries(id)
    if (!ok) throw new ApiError(404, "Series not found")

    // Delete all B2 assets irrecoverably
    // 1. Delete per-page URLs for upload-type chapters
    const pageKeys = chapters
      .filter((c) => c.source_type === "upload" && c.pages?.length > 0)
      .flatMap((c) =>
        c.pages.map((url) => {
          const match = url.match(/image\.neescan\.world\/(.+)$/)
          return match ? match[1] : null
        }).filter(Boolean) as string[]
      )
    if (pageKeys.length > 0) {
      await deleteS3Objects(pageKeys).catch((err) =>
        console.error("B2 chapter pages cleanup failed for series", id, err)
      )
    }

    // 2. Delete covers and banners folder for this series (by prefix pattern)
    await deleteS3Folder(`chapters/${id}`).catch((err) =>
      console.error("B2 chapters folder cleanup failed for series", id, err)
    )

    return NextResponse.json({ success: true })
  } catch (err) {
    return handleError(err)
  }
}
