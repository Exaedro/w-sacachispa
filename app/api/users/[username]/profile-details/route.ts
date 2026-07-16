import { NextResponse } from "next/server"
import { findUserByUsername } from "@/lib/services/users"
import { getUserProfileDetails } from "@/lib/services/interactions"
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

    const details = await getUserProfileDetails(user.id)
    return NextResponse.json(details)
  } catch (err) {
    return handleError(err)
  }
}
