import { NextResponse } from "next/server"
import { requireAuth, handleError, ApiError } from "@/lib/api-helpers"
import { sql } from "@/lib/db"
import type { User } from "@/lib/types"
import { z } from "zod"

const USER_COLUMNS = "id, email, username, role, profile_image_url, bio, banner_image_url, created_at, updated_at"

const imagesSchema = z.object({
  profile_image_url: z.string().url().nullable().or(z.literal("")).optional(),
  banner_image_url: z.string().url().nullable().or(z.literal("")).optional(),
})

// PATCH /api/users/me/images — Update only profile/banner images, no username check
export async function PATCH(req: Request) {
  try {
    const payload = requireAuth(req)
    const userId = payload.sub

    const body = await req.json()
    const parsed = imagesSchema.safeParse(body)
    if (!parsed.success) throw new ApiError(400, "Invalid input", parsed.error.flatten())

    const { profile_image_url, banner_image_url } = parsed.data

    const currentRows = await sql<{ profile_image_url: string | null; banner_image_url: string | null }[]>`
      select profile_image_url, banner_image_url from users where id = ${userId}::uuid
    `
    if (!currentRows[0]) throw new ApiError(404, "User not found")

    const newProfile = profile_image_url !== undefined ? (profile_image_url || null) : currentRows[0].profile_image_url
    const newBanner = banner_image_url !== undefined ? (banner_image_url || null) : currentRows[0].banner_image_url

    const rows = await sql<User[]>`
      update users set
        profile_image_url = ${newProfile},
        banner_image_url  = ${newBanner},
        updated_at = now()
      where id = ${userId}::uuid
      returning ${sql.unsafe(USER_COLUMNS)}
    `

    return NextResponse.json({ user: rows[0] })
  } catch (err) {
    return handleError(err)
  }
}
