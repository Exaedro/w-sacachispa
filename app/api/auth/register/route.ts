import { NextResponse } from "next/server"
import { registerSchema } from "@/lib/validation"
import { createUser, findUserByEmail } from "@/lib/services/users"
import { signToken } from "@/lib/auth"
import { ApiError, handleError } from "@/lib/api-helpers"

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const parsed = registerSchema.safeParse(body)
    if (!parsed.success) throw new ApiError(400, "Invalid input", parsed.error.flatten())

    const existing = await findUserByEmail(parsed.data.email)
    if (existing) throw new ApiError(409, "An account with this email already exists")

    const user = await createUser({ ...parsed.data, role: "user" })
    const token = signToken({ sub: user.id, email: user.email, role: user.role })
    return NextResponse.json({ user, token }, { status: 201 })
  } catch (err) {
    return handleError(err)
  }
}
