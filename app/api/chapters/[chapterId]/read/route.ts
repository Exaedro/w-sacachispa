import { NextResponse } from "next/server"
import { requireAuth, handleError } from "@/lib/api-helpers"
import { markChapterAsRead, unmarkChapterAsRead } from "@/lib/services/users"

interface RouteParams {
  params: Promise<{ chapterId: string }>
}

export async function POST(req: Request, { params }: RouteParams) {
  try {
    const payload = requireAuth(req)
    const { chapterId } = await params
    await markChapterAsRead(payload.sub, chapterId)
    return NextResponse.json({ success: true })
  } catch (err) {
    return handleError(err)
  }
}

export async function DELETE(req: Request, { params }: RouteParams) {
  try {
    const payload = requireAuth(req)
    const { chapterId } = await params
    await unmarkChapterAsRead(payload.sub, chapterId)
    return NextResponse.json({ success: true })
  } catch (err) {
    return handleError(err)
  }
}
