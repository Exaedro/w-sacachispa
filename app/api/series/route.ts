import { NextResponse } from "next/server"
import { listSeries, createSeries } from "@/lib/services/series"
import { seriesInputSchema } from "@/lib/validation"
import { ApiError, handleError, requireAdmin } from "@/lib/api-helpers"

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const result = await listSeries({
      page: searchParams.get("page") ? Number(searchParams.get("page")) : undefined,
      pageSize: searchParams.get("pageSize") ? Number(searchParams.get("pageSize")) : undefined,
      search: searchParams.get("search") || undefined,
      status: searchParams.get("status") || undefined,
      type: searchParams.get("type") || undefined,
      genre: searchParams.get("genre") || undefined,
      sort: (searchParams.get("sort") as never) || undefined,
      featured: searchParams.get("featured") === "true" || undefined,
      popular: searchParams.get("popular") === "true" || undefined,
    })
    return NextResponse.json(result)
  } catch (err) {
    return handleError(err)
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin(req)
    const body = await req.json()
    const parsed = seriesInputSchema.safeParse(body)
    if (!parsed.success) throw new ApiError(400, "Invalid input", parsed.error.flatten())
    const series = await createSeries(parsed.data)
    return NextResponse.json({ series }, { status: 201 })
  } catch (err) {
    return handleError(err)
  }
}
