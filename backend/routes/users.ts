import { Router } from "express"
import type { Request, Response } from "express"
import { authenticate, requireAuth } from "../middleware/auth"
import { findUserByUsername, updateUserProfile, isUsernameTaken, getUserReadChapterIds } from "../../lib/services/users"
import { getUserRecentComments } from "../../lib/services/comments"
import { z } from "zod"

export const usersRouter = Router()

const usernameRegex = /^[a-zA-Z0-9_]+$/
const updateProfileSchema = z.object({
  username: z.string().min(3).max(20).regex(usernameRegex, {
    message: "Username can only contain letters, numbers, and underscores"
  }),
  bio: z.string().max(160).nullable().optional(),
  profile_image_url: z.string().url().nullable().or(z.literal("")).optional(),
  banner_image_url: z.string().url().nullable().or(z.literal("")).optional(),
})

// GET /api/users/me/read-chapters - Get current user's read chapters
usersRouter.get("/me/read-chapters", authenticate, requireAuth, async (req: Request, res: Response) => {
  try {
    const chapterIds = await getUserReadChapterIds(req.auth!.sub)
    res.json({ chapterIds })
  } catch (error) {
    console.error("[users] GET read-chapters error:", error)
    res.status(500).json({ error: "Internal server error" })
  }
})

// GET /api/users/:username - Get public profile
usersRouter.get("/:username", async (req: Request, res: Response) => {

  try {
    const { username } = req.params
    const user = await findUserByUsername(username)
    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }

    const comments = await getUserRecentComments(user.id, 20)
    res.json({ user, comments })
  } catch (error) {
    console.error("[users] GET profile error:", error)
    res.status(500).json({ error: "Internal server error" })
  }
})

// PATCH /api/users/me - Update own profile
usersRouter.patch("/me", authenticate, requireAuth, async (req: Request, res: Response) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() })
    }

    const userId = req.auth!.sub
    const { username, bio, profile_image_url, banner_image_url } = parsed.data

    const usernameTaken = await isUsernameTaken(username, userId)
    if (usernameTaken) {
      return res.status(409).json({ error: "Username is already taken" })
    }

    const updatedUser = await updateUserProfile(userId, {
      username,
      bio: bio !== undefined ? bio : null,
      profile_image_url: profile_image_url || null,
      banner_image_url: banner_image_url || null,
    })

    res.json({ user: updatedUser })
  } catch (error) {
    console.error("[users] PATCH profile error:", error)
    res.status(500).json({ error: "Internal server error" })
  }
})

// GET /api/users/:username/profile-details - Get full details for profile view
usersRouter.get("/:username/profile-details", async (req: Request, res: Response) => {
  try {
    const { username } = req.params
    const user = await findUserByUsername(username)
    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }

    const { getUserProfileDetails } = await import("../../lib/services/interactions")
    const details = await getUserProfileDetails(user.id)
    res.json(details)
  } catch (error) {
    console.error("[users] GET profile details error:", error)
    res.status(500).json({ error: "Internal server error" })
  }
})

// GET /api/users/me/interactions/:seriesId - Get user interaction with a series
usersRouter.get("/me/interactions/:seriesId", authenticate, requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.auth!.sub
    const { seriesId } = req.params
    const { getUserSeriesInteraction } = await import("../../lib/services/interactions")
    const interaction = await getUserSeriesInteraction(userId, seriesId)
    res.json(interaction)
  } catch (error) {
    console.error("[users] GET interactions error:", error)
    res.status(500).json({ error: "Internal server error" })
  }
})

// POST /api/users/me/interactions/:seriesId - Update user interaction with a series
usersRouter.post("/me/interactions/:seriesId", authenticate, requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.auth!.sub
    const { seriesId } = req.params
    const { is_favorite, status, rating } = req.body

    const { upsertUserSeriesInteraction } = await import("../../lib/services/interactions")
    const interaction = await upsertUserSeriesInteraction(userId, seriesId, {
      is_favorite,
      status,
      rating
    })
    res.json(interaction)
  } catch (error) {
    console.error("[users] POST interactions error:", error)
    res.status(500).json({ error: "Internal server error" })
  }
})

