import { Router } from "express"
import type { Request, Response } from "express"
import {
  listSeries,
  listAllGenres,
  getSeriesBySlug,
  createSeries,
  updateSeries,
  deleteSeries,
  getRelatedSeries,
  incrementViewCount,
  createChapter,
  bulkCreateChapters,
  deleteChapter,
  getSeriesById,
  listChapters,
} from "../../lib/services/series"
import { bulkChapterSchema, chapterInputSchema, seriesInputSchema } from "../../lib/validation"
import { authenticate, requireAdmin } from "../middleware/auth"
import { sql } from "../../lib/db"
const { ZipArchive } = require("archiver")

async function fetchImageToArchive(archive: any, url: string, filepath: string) {
  try {
    const res = await fetch(url)
    if (!res.ok) {
      console.warn(`[ZIP] Failed to fetch image ${url}: ${res.statusText}`)
      return
    }
    const buffer = Buffer.from(await res.arrayBuffer())
    archive.append(buffer, { name: filepath })
  } catch (err) {
    console.error(`[ZIP] Error fetching image ${url}:`, err)
  }
}

export const seriesRouter = Router()

// ---------- Public ----------

seriesRouter.get("/", async (req: Request, res: Response) => {
  const result = await listSeries({
    page: req.query.page ? Number(req.query.page) : undefined,
    pageSize: req.query.pageSize ? Number(req.query.pageSize) : undefined,
    search: (req.query.search as string) || undefined,
    status: (req.query.status as string) || undefined,
    type: (req.query.type as string) || undefined,
    genre: (req.query.genre as string) || undefined,
    sort: (req.query.sort as never) || undefined,
    featured: req.query.featured === "true",
    popular: req.query.popular === "true",
  })
  res.json(result)
})

seriesRouter.get("/:slug", async (req: Request, res: Response) => {
  const { slug } = req.params
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug)
  const series = isUuid
    ? await getSeriesById(slug)
    : await getSeriesBySlug(slug)
  if (!series) return res.status(404).json({ error: "Series not found" })
  res.json({ series })
})

seriesRouter.post("/:id/view", async (req: Request, res: Response) => {
  await incrementViewCount(req.params.id)
  res.json({ ok: true })
})

seriesRouter.get("/:slug/related", async (req: Request, res: Response) => {
  const series = await getSeriesBySlug(req.params.slug)
  if (!series) return res.status(404).json({ error: "Series not found" })
  const related = await getRelatedSeries(series)
  res.json({ items: related })
})

seriesRouter.get("/meta/genres", async (_req: Request, res: Response) => {
  const genres = await listAllGenres()
  res.json({ genres })
})

// ---------- Admin ----------

seriesRouter.post("/", authenticate, requireAdmin, async (req: Request, res: Response) => {
  const parsed = seriesInputSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() })
  const created = await createSeries(parsed.data)
  res.status(201).json({ series: created })
})

seriesRouter.put("/:id", authenticate, requireAdmin, async (req: Request, res: Response) => {
  const parsed = seriesInputSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() })
  const updated = await updateSeries(req.params.id, parsed.data)
  if (!updated) return res.status(404).json({ error: "Series not found" })
  res.json({ series: updated })
})

seriesRouter.delete("/:id", authenticate, requireAdmin, async (req: Request, res: Response) => {
  const ok = await deleteSeries(req.params.id)
  if (!ok) return res.status(404).json({ error: "Series not found" })
  res.json({ success: true })
})

seriesRouter.get("/:id/chapters", async (req: Request, res: Response) => {
  const chapters = await listChapters(req.params.id)
  res.json({ chapters })
})

seriesRouter.post("/:id/chapters", authenticate, requireAdmin, async (req: Request, res: Response) => {
  const series = await getSeriesById(req.params.id)
  if (!series) return res.status(404).json({ error: "Series not found" })
  const parsed = chapterInputSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() })
  const chapter = await createChapter(req.params.id, parsed.data)
  res.status(201).json({ chapter })
})

seriesRouter.post("/:id/chapters/bulk", authenticate, requireAdmin, async (req: Request, res: Response) => {
  const series = await getSeriesById(req.params.id)
  if (!series) return res.status(404).json({ error: "Series not found" })
  const parsed = bulkChapterSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() })
  const count = await bulkCreateChapters(req.params.id, parsed.data.chapters)
  res.status(201).json({ count })
})

seriesRouter.get("/:id/chapters/download-bulk", authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const seriesId = req.params.id
    const series = await getSeriesById(seriesId)
    if (!series) return res.status(404).json({ error: "Series not found" })

    const chapters = await sql<{ id: string, chapter_number: number, pages: string[], source_type: string }[]>`
      SELECT id, chapter_number, pages, source_type
      FROM chapters
      WHERE series_id = ${seriesId} AND source_type = 'upload'
      ORDER BY chapter_number ASC
    `

    if (!chapters || chapters.length === 0) {
      return res.status(400).json({ error: "No uploaded chapters found to download" })
    }

    const banners = await sql<{ id: string, image_url: string, position: string, sort_order: number }[]>`
      SELECT id, image_url, position, sort_order
      FROM chapter_banners 
      WHERE series_id = ${seriesId} OR series_id IS NULL
      ORDER BY sort_order ASC, created_at ASC
    `

    const topBanners = banners.filter((b) => b.position === "start")
    const bottomBanners = banners.filter((b) => b.position === "end")

    const firstWord = series.title.split(" ")[0] || "Series"
    const filename = `${firstWord} Bulk Chapters.zip`

    res.setHeader("Content-Type", "application/zip")
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`)

    const archive = new ZipArchive({ zlib: { level: 5 } })
    archive.pipe(res)

    archive.on('error', (err: any) => {
      console.error("[ZIP] Archive error:", err)
      if (!res.headersSent) {
        res.status(500).json({ error: "Archiving error" })
      }
    })

    // Process all chapters sequentially
    for (const chapter of chapters) {
      if (!chapter.pages || chapter.pages.length === 0) continue

      const folderName = `Chapter ${chapter.chapter_number}`

      for (let i = 0; i < topBanners.length; i++) {
        const banner = topBanners[i]
        const ext = banner.image_url.split('.').pop() || 'jpg'
        await fetchImageToArchive(archive, banner.image_url, `${folderName}/000-banner${i + 1}.${ext}`)
      }

      for (let i = 0; i < chapter.pages.length; i++) {
        const pageUrl = chapter.pages[i]
        const ext = pageUrl.split('.').pop() || 'jpg'
        const pageNum = String(i + 1).padStart(3, '0')
        await fetchImageToArchive(archive, pageUrl, `${folderName}/${pageNum}.${ext}`)
      }

      for (let i = 0; i < bottomBanners.length; i++) {
        const banner = bottomBanners[i]
        const ext = banner.image_url.split('.').pop() || 'jpg'
        await fetchImageToArchive(archive, banner.image_url, `${folderName}/999-finalbanner${i + 1}.${ext}`)
      }
    }

    await archive.finalize()

  } catch (err) {
    console.error("[bulk download] error:", err)
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error" })
    }
  }
})
