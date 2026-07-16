import { NextResponse } from "next/server"
import { listChapters, createChapter } from "@/lib/services/series"
import { chapterInputSchema } from "@/lib/validation"
import { ApiError, handleError, requireAdmin } from "@/lib/api-helpers"

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const chapters = await listChapters(id)
    return NextResponse.json({ chapters })
  } catch (err) {
    return handleError(err)
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req)
    const { id } = await params
    const body = await req.json()
    const parsed = chapterInputSchema.safeParse(body)
    if (!parsed.success) throw new ApiError(400, "Invalid input", parsed.error.flatten())
    const chapter = await createChapter(id, parsed.data)
    return NextResponse.json({ chapter }, { status: 201 })
  } catch (err) {
    return handleError(err)
  }
}
