import { NextResponse } from "next/server"
import { bulkCreateChapters } from "@/lib/services/series"
import { bulkChapterSchema } from "@/lib/validation"
import { ApiError, handleError, requireAdmin } from "@/lib/api-helpers"

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req)
    const { id } = await params
    const body = await req.json()
    const parsed = bulkChapterSchema.safeParse(body)
    if (!parsed.success) throw new ApiError(400, "Invalid input", parsed.error.flatten())
    const count = await bulkCreateChapters(id, parsed.data.chapters)
    return NextResponse.json({ count }, { status: 201 })
  } catch (err) {
    return handleError(err)
  }
}
