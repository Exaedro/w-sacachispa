import { NextResponse } from "next/server"
import { requireAuth, handleError } from "@/lib/api-helpers"
import { getUserReadChapterIds } from "@/lib/services/users"

export async function GET(req: Request) {
  try {
    const payload = requireAuth(req)
    const chapterIds = await getUserReadChapterIds(payload.sub)
    return NextResponse.json({ chapterIds })
  } catch (err) {
    return handleError(err)
  }
}
