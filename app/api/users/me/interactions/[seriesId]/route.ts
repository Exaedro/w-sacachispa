import { NextResponse } from "next/server"
import { requireAuth, handleError } from "@/lib/api-helpers"
import { getUserSeriesInteraction, upsertUserSeriesInteraction } from "@/lib/services/interactions"

export async function GET(
  req: Request,
  { params }: { params: Promise<{ seriesId: string }> }
) {
  try {
    const auth = requireAuth(req)

    const { seriesId } = await params
    const interaction = await getUserSeriesInteraction(auth.sub, seriesId)
    return NextResponse.json(interaction)
  } catch (err) {
    return handleError(err)
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ seriesId: string }> }
) {
  try {
    const auth = requireAuth(req)

    const { seriesId } = await params
    const body = await req.json()
    const { is_favorite, status, rating } = body

    const interaction = await upsertUserSeriesInteraction(auth.sub, seriesId, {
      is_favorite,
      status,
      rating
    })
    return NextResponse.json(interaction)
  } catch (err) {
    return handleError(err)
  }
}
