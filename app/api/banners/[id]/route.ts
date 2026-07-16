import { NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { requireAdmin, handleError, ApiError } from "@/lib/api-helpers"

export const runtime = "nodejs"

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req)
    const { id } = await params
    const body = await req.json()

    const [banner] = await sql`
      UPDATE chapter_banners
      SET
        image_url  = COALESCE(${body.image_url ?? null}, image_url),
        link_url   = ${body.link_url !== undefined ? (body.link_url || null) : sql`link_url`},
        position   = COALESCE(${body.position ?? null}, position),
        is_active  = COALESCE(${body.is_active ?? null}, is_active),
        sort_order = COALESCE(${body.sort_order ?? null}, sort_order),
        series_id  = ${body.series_id !== undefined ? (body.series_id || null) : sql`series_id`},
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *, (SELECT title FROM series WHERE id = chapter_banners.series_id) as series_title
    `
    if (!banner) throw new ApiError(404, "Banner not found")
    return NextResponse.json({ banner })
  } catch (err) {
    return handleError(err)
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req)
    const { id } = await params
    await sql`DELETE FROM chapter_banners WHERE id = ${id}`
    return NextResponse.json({ success: true })
  } catch (err) {
    return handleError(err)
  }
}
