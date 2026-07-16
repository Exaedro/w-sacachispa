import { NextResponse } from "next/server"
import { requireAuth, handleError, ApiError } from "@/lib/api-helpers"
import { isUsernameTaken, updateUserProfile } from "@/lib/services/users"
import { z } from "zod"

const usernameRegex = /^[a-zA-Z0-9_]+$/
const updateProfileSchema = z.object({
  username: z.string().min(3).max(20).regex(usernameRegex, {
    message: "Username can only contain letters, numbers, and underscores"
  }),
  bio: z.string().max(160).nullable().optional(),
  profile_image_url: z.string().url().nullable().or(z.literal("")).optional(),
  banner_image_url: z.string().url().nullable().or(z.literal("")).optional(),
})

export async function PATCH(req: Request) {
  try {
    const payload = requireAuth(req)
    const userId = payload.sub

    const body = await req.json()
    const parsed = updateProfileSchema.safeParse(body)
    if (!parsed.success) {
      throw new ApiError(400, "Invalid input", parsed.error.flatten())
    }

    const { username, bio, profile_image_url, banner_image_url } = parsed.data

    const usernameTaken = await isUsernameTaken(username, userId)
    if (usernameTaken) {
      throw new ApiError(409, "Username is already taken")
    }

    const updatedUser = await updateUserProfile(userId, {
      username,
      bio: bio !== undefined ? bio : null,
      profile_image_url: profile_image_url || null,
      banner_image_url: banner_image_url || null,
    })

    return NextResponse.json({ user: updatedUser })
  } catch (err) {
    return handleError(err)
  }
}
