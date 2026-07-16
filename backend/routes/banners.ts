import { Router } from "express"
import type { Request, Response } from "express"
import { sql } from "../../lib/db"
import { authenticate, requireAdmin } from "../middleware/auth"

export const bannersRouter = Router()

// GET /api/banners
bannersRouter.get("/", async (req: Request, res: Response) => {
  try {
    const seriesId = req.query.series_id as string | undefined

    let rows
    if (seriesId) {
      rows = await sql`
        SELECT cb.*, s.title as series_title
        FROM chapter_banners cb
        LEFT JOIN series s ON cb.series_id = s.id
        WHERE (cb.series_id = ${seriesId}::uuid OR cb.series_id IS NULL)
        ORDER BY cb.sort_order ASC, cb.created_at ASC
      `
    } else {
      rows = await sql`
        SELECT cb.*, s.title as series_title
        FROM chapter_banners cb
        LEFT JOIN series s ON cb.series_id = s.id
        ORDER BY cb.sort_order ASC, cb.created_at ASC
      `
    }
    res.json({ banners: rows })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Internal server error" })
  }
})

// POST /api/banners
bannersRouter.post("/", authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { image_url, link_url, position, sort_order, series_id } = req.body

    if (!image_url) return res.status(400).json({ error: "image_url is required" })
    if (!position || !["start", "end"].includes(position)) {
      return res.status(400).json({ error: "position must be 'start' or 'end'" })
    }

    const [banner] = await sql`
      INSERT INTO chapter_banners (image_url, link_url, position, sort_order, series_id)
      VALUES (${image_url}, ${link_url ?? null}, ${position}, ${sort_order ?? 0}, ${series_id ? series_id : null}::uuid)
      RETURNING *, (SELECT title FROM series WHERE id = chapter_banners.series_id) as series_title
    `
    res.status(201).json({ banner })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Internal server error" })
  }
})

// PATCH /api/banners/:id
bannersRouter.patch("/:id", authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const body = req.body

    const [banner] = await sql`
      UPDATE chapter_banners
      SET
        image_url  = COALESCE(${body.image_url ?? null}, image_url),
        link_url   = ${body.link_url !== undefined ? (body.link_url || null) : sql`link_url`},
        position   = COALESCE(${body.position ?? null}, position),
        is_active  = COALESCE(${body.is_active ?? null}, is_active),
        sort_order = COALESCE(${body.sort_order ?? null}, sort_order),
        series_id  = ${body.series_id !== undefined ? (body.series_id ? body.series_id : null) : sql`series_id`}::uuid,
        updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *, (SELECT title FROM series WHERE id = chapter_banners.series_id) as series_title
    `
    if (!banner) return res.status(404).json({ error: "Banner not found" })
    res.json({ banner })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Internal server error" })
  }
})

// DELETE /api/banners/:id
bannersRouter.delete("/:id", authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const rows = await sql`DELETE FROM chapter_banners WHERE id = ${id}::uuid RETURNING id`
    if (rows.length === 0) return res.status(404).json({ error: "Banner not found" })
    res.json({ success: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Internal server error" })
  }
})
