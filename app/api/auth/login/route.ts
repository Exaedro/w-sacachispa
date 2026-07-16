import { NextResponse } from "next/server"
import { loginSchema } from "@/lib/validation"
import { validateCredentials } from "@/lib/services/users"
import { signToken } from "@/lib/auth"
import { ApiError, handleError } from "@/lib/api-helpers"

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const parsed = loginSchema.safeParse(body)
    if (!parsed.success) throw new ApiError(400, "Invalid input", parsed.error.flatten())

    const user = await validateCredentials(parsed.data.email, parsed.data.password)
    if (!user) throw new ApiError(401, "Invalid email or password")

    const token = signToken({ sub: user.id, email: user.email, role: user.role })
    return NextResponse.json({ user, token })
  } catch (err) {
    return handleError(err)
  }
}
