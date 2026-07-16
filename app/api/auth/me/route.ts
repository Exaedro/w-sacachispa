import { NextResponse } from "next/server"
import { findUserById } from "@/lib/services/users"
import { requireAuth, handleError } from "@/lib/api-helpers"

export async function GET(req: Request) {
  try {
    const payload = requireAuth(req)
    const user = await findUserById(payload.sub)
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })
    return NextResponse.json({ user })
  } catch (err) {
    return handleError(err)
  }
}
