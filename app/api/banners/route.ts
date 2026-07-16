import { NextResponse } from "next/server"
import { sql } from "@/lib/db"
import { requireAdmin, handleError, ApiError } from "@/lib/api-helpers"

export const runtime = "nodejs"

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const seriesId = searchParams.get("series_id")

    let rows
    if (seriesId) {
      // Return banners for this specific series + global banners
      rows = await sql`
        SELECT cb.*, s.title as series_title
        FROM chapter_banners cb
        LEFT JOIN series s ON cb.series_id = s.id
        WHERE (cb.series_id = ${seriesId} OR cb.series_id IS NULL)
        ORDER BY cb.sort_order ASC, cb.created_at ASC
      `
    } else {
      // Return all banners (admin listing)
      rows = await sql`
        SELECT cb.*, s.title as series_title
        FROM chapter_banners cb
        LEFT JOIN series s ON cb.series_id = s.id
        ORDER BY cb.sort_order ASC, cb.created_at ASC
      `
    }
    return NextResponse.json({ banners: rows })
  } catch (err) {
    return handleError(err)
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin(req)
    const { image_url, link_url, position, sort_order, series_id } = await req.json()

    if (!image_url) throw new ApiError(400, "image_url is required")
    if (!position || !["start", "end"].includes(position))
      throw new ApiError(400, "position must be 'start' or 'end'")

    const [banner] = await sql`
      INSERT INTO chapter_banners (image_url, link_url, position, sort_order, series_id)
      VALUES (${image_url}, ${link_url ?? null}, ${position}, ${sort_order ?? 0}, ${series_id ?? null})
      RETURNING *, (SELECT title FROM series WHERE id = chapter_banners.series_id) as series_title
    `
    return NextResponse.json({ banner }, { status: 201 })
  } catch (err) {
    return handleError(err)
  }
}
