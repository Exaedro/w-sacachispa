import { NextResponse } from "next/server"
import { deleteChapter, getChapterById, updateChapter } from "@/lib/services/series"
import { deleteS3Objects } from "@/lib/s3"
import { ApiError, handleError, requireAdmin } from "@/lib/api-helpers"

export async function GET(_req: Request, { params }: { params: Promise<{ chapterId: string }> }) {
  try {
    const { chapterId } = await params
    const chapter = await getChapterById(chapterId)
    if (!chapter) throw new ApiError(404, "Chapter not found")
    return NextResponse.json({ chapter })
  } catch (err) {
    return handleError(err)
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ chapterId: string }> }) {
  try {
    await requireAdmin(req)
    const { chapterId } = await params
    const body = await req.json()

    const chapter = await updateChapter(chapterId, {
      title: body.title,
      chapter_number: body.chapter_number,
      pages: body.pages,
      page_count: body.page_count,
    })

    if (!chapter) throw new ApiError(404, "Chapter not found")
    return NextResponse.json({ chapter })
  } catch (err) {
    return handleError(err)
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ chapterId: string }> }) {
  try {
    await requireAdmin(req)
    const { chapterId } = await params
    const chapter = await deleteChapter(chapterId)
    if (!chapter) throw new ApiError(404, "Chapter not found")

    // Delete all uploaded pages from B2 irrecoverably
    if (chapter.source_type === "upload" && chapter.pages?.length > 0) {
      const keys = chapter.pages.map((url) => {
        // Extract the key from the CDN URL: everything after image.neescan.world/
        const match = url.match(/uwu\.sacachispa\.site\/(.+)$/)
        return match ? match[1] : null
      }).filter(Boolean) as string[]

      await deleteS3Objects(keys).catch((err) =>
        console.error("B2 cleanup failed for chapter", chapterId, err)
      )
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    return handleError(err)
  }
}
