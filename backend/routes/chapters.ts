import { Router } from "express"
import type { Request, Response } from "express"
import { getChapterById, updateChapter, deleteChapter } from "../../lib/services/series"
import { markChapterAsRead, unmarkChapterAsRead } from "../../lib/services/users"
import { deleteS3Objects } from "../../lib/s3"
import { authenticate, requireAdmin, requireAuth } from "../middleware/auth"
import { sql } from "../../lib/db"
import { getSeriesById } from "../../lib/services/series"
const { ZipArchive } = require("archiver")

async function fetchImageToArchive(archive: any, url: string, filename: string) {
  try {
    const res = await fetch(url)
    if (!res.ok) {
      console.warn(`[ZIP] Failed to fetch image ${url}: ${res.statusText}`)
      return
    }
    const buffer = Buffer.from(await res.arrayBuffer())
    archive.append(buffer, { name: filename })
  } catch (err) {
    console.error(`[ZIP] Error fetching image ${url}:`, err)
  }
}

export const chaptersRouter = Router()

// GET /api/chapters/:chapterId
chaptersRouter.get("/:chapterId", async (req: Request, res: Response) => {
  try {
    const chapter = await getChapterById(req.params.chapterId)
    if (!chapter) return res.status(404).json({ error: "Chapter not found" })
    res.json({ chapter })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Internal server error" })
  }
})

// GET /api/chapters/:chapterId/download
chaptersRouter.get("/:chapterId/download", authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { chapterId } = req.params
    const chapter = await getChapterById(chapterId)
    if (!chapter) return res.status(404).json({ error: "Chapter not found" })
    if (chapter.source_type !== "upload" || !chapter.pages || chapter.pages.length === 0) {
      return res.status(400).json({ error: "Cannot download chapter with no uploaded pages" })
    }

    const series = await getSeriesById(chapter.series_id)
    if (!series) return res.status(404).json({ error: "Series not found" })

    const banners = await sql<{ id: string, image_url: string, position: string, sort_order: number }[]>`
      SELECT id, image_url, position, sort_order
      FROM chapter_banners 
      WHERE series_id = ${chapter.series_id} OR series_id IS NULL
      ORDER BY sort_order ASC, created_at ASC
    `

    const topBanners = banners.filter((b) => b.position === "start")
    const bottomBanners = banners.filter((b) => b.position === "end")

    const firstWord = series.title.split(" ")[0] || "Chapter"
    const filename = `${firstWord} ${chapter.chapter_number}.zip`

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

    // Wait for all fetch appendings, then finalize
    for (let i = 0; i < topBanners.length; i++) {
      const banner = topBanners[i]
      const ext = banner.image_url.split('.').pop() || 'jpg'
      await fetchImageToArchive(archive, banner.image_url, `000-banner${i + 1}.${ext}`)
    }

    for (let i = 0; i < chapter.pages.length; i++) {
      const pageUrl = chapter.pages[i]
      const ext = pageUrl.split('.').pop() || 'jpg'
      const pageNum = String(i + 1).padStart(3, '0')
      await fetchImageToArchive(archive, pageUrl, `${pageNum}.${ext}`)
    }

    for (let i = 0; i < bottomBanners.length; i++) {
      const banner = bottomBanners[i]
      const ext = banner.image_url.split('.').pop() || 'jpg'
      await fetchImageToArchive(archive, banner.image_url, `999-finalbanner${i + 1}.${ext}`)
    }

    await archive.finalize()

  } catch (err) {
    console.error("[chapters download] error:", err)
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error" })
    }
  }
})

// PATCH /api/chapters/:chapterId
chaptersRouter.patch("/:chapterId", authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { chapterId } = req.params
    const chapter = await updateChapter(chapterId, {
      title: req.body.title,
      chapter_number: req.body.chapter_number,
      pages: req.body.pages,
      page_count: req.body.page_count,
    })
    if (!chapter) return res.status(404).json({ error: "Chapter not found" })
    res.json({ chapter })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Internal server error" })
  }
})

// DELETE /api/chapters/:chapterId
chaptersRouter.delete("/:chapterId", authenticate, requireAdmin, async (req: Request, res: Response) => {
  try {
    const { chapterId } = req.params
    const chapter = await deleteChapter(chapterId)
    if (!chapter) return res.status(404).json({ error: "Chapter not found" })

    // Delete all uploaded pages from B2 irrecoverably
    if (chapter.source_type === "upload" && chapter.pages?.length > 0) {
      const keys = chapter.pages.map((url) => {
        const match = url.match(/uwu\.sacachispa\.site\/(.+)$/)
        return match ? match[1] : null
      }).filter(Boolean) as string[]

      await deleteS3Objects(keys).catch((err) =>
        console.error("B2 cleanup failed for chapter", chapterId, err)
      )
    }

    res.json({ success: true })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Internal server error" })
  }
})

// POST /api/chapters/:chapterId/read
chaptersRouter.post("/:chapterId/read", authenticate, requireAuth, async (req: Request, res: Response) => {
  try {
    const { chapterId } = req.params
    const chapter = await getChapterById(chapterId)
    if (!chapter) return res.status(404).json({ error: "Chapter not found" })

    await markChapterAsRead(req.auth!.sub, chapterId)
    res.json({ success: true })
  } catch (err) {
    console.error("[chapters] POST read error:", err)
    res.status(500).json({ error: "Internal server error" })
  }
})

// DELETE /api/chapters/:chapterId/read
chaptersRouter.delete("/:chapterId/read", authenticate, requireAuth, async (req: Request, res: Response) => {
  try {
    const { chapterId } = req.params
    await unmarkChapterAsRead(req.auth!.sub, chapterId)
    res.json({ success: true })
  } catch (err) {
    console.error("[chapters] DELETE read error:", err)
    res.status(500).json({ error: "Internal server error" })
  }
})

