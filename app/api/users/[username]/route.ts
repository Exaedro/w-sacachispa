import { NextResponse } from "next/server"
import { findUserByUsername } from "@/lib/services/users"
import { getUserRecentComments } from "@/lib/services/comments"
import { handleError } from "@/lib/api-helpers"

export async function GET(
  req: Request,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await params
    const user = await findUserByUsername(username)
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const comments = await getUserRecentComments(user.id, 20)
    return NextResponse.json({ user, comments })
  } catch (err) {
    return handleError(err)
  }
}
