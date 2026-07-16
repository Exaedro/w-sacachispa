import { Router } from "express"
import type { Request, Response } from "express"
import { authenticate, requireAuth } from "../middleware/auth"
import { 
  createComment, 
  listComments, 
  reactToComment, 
  deleteComment,
  getCommentById,
  updateComment
} from "../../lib/services/comments"
import { z } from "zod"

import { getIO } from "../socket"

export const commentsRouter = Router()

const getRoom = (comment: any) => {
  if (comment.series_id) return `series-${comment.series_id}`
  if (comment.chapter_id) return `chapter-${comment.chapter_id}`
  return "global"
}

const createCommentSchema = z.object({
  series_id: z.string().uuid().optional(),
  chapter_id: z.string().uuid().optional(),
  parent_id: z.string().uuid().optional(),
  content: z.string().min(1).max(10000),
  attachments: z.array(z.object({
    url: z.string().url(),
    x: z.number().default(0),
    y: z.number().default(0),
    width: z.number().default(200),
    height: z.number().default(200)
  })).optional()
})

// List comments for a series
commentsRouter.get("/series/:id", authenticate, async (req: Request, res: Response) => {
  const depth = parseInt(req.query.depth as string) || 3
  const comments = await listComments({
    seriesId: req.params.id as string,
    userId: req.auth?.sub,
    depth: depth
  })
  res.json(comments)
})

// List comments for a chapter
commentsRouter.get("/chapter/:id", authenticate, async (req: Request, res: Response) => {
  const depth = parseInt(req.query.depth as string) || 3
  const comments = await listComments({
    chapterId: req.params.id as string,
    userId: req.auth?.sub,
    depth: depth
  })
  res.json(comments)
})

// List replies for a parent comment (for "load more")
commentsRouter.get("/:id/replies", authenticate, async (req: Request, res: Response) => {
  const limit = parseInt(req.query.limit as string) || 10
  const offset = parseInt(req.query.offset as string) || 0
  const replies = await listComments({
    parentId: req.params.id as string,
    userId: req.auth?.sub,
    limit,
    offset,
    depth: 0 // Fetch only flat replies for "load more"
  })
  res.json(replies)
})

// Create a comment
commentsRouter.post("/", authenticate, requireAuth, async (req: Request, res: Response) => {
  const parsed = createCommentSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() })
  }

  const comment = await createComment({
    ...parsed.data,
    user_id: req.auth!.sub
  })
  
  getIO().to(getRoom(comment)).emit("newComment", comment)
  
  res.status(201).json(comment)
})

// React to a comment
commentsRouter.post("/:id/react", authenticate, requireAuth, async (req: Request, res: Response) => {
  const { reaction } = req.body
  if (!reaction || typeof reaction !== "string") {
    return res.status(400).json({ error: "Reaction is required" })
  }

  await reactToComment(req.params.id as string, req.auth!.sub, reaction)
  const updatedComment = await getCommentById(req.params.id as string, req.auth!.sub)
  if (updatedComment) {
    getIO().to(getRoom(updatedComment)).emit("updateComment", updatedComment)
  }
  res.json({ success: true, reactions: updatedComment?.reactions, user_reaction: updatedComment?.user_reaction })
})

const updateCommentSchema = z.object({
  content: z.string().min(1).max(10000),
  attachments: z.array(z.object({
    url: z.string().url(),
    x: z.number().default(0),
    y: z.number().default(0),
    width: z.number().default(200),
    height: z.number().default(200)
  })).optional()
})

// Update a comment
commentsRouter.put("/:id", authenticate, requireAuth, async (req: Request, res: Response) => {
  const parsed = updateCommentSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() })
  }

  try {
    const updated = await updateComment(req.params.id as string, req.auth!.sub, parsed.data)
    if (!updated) return res.status(404).json({ error: "Comment not found" })

    getIO().to(getRoom(updated)).emit("updateComment", updated)
    res.json(updated)
  } catch (err: any) {
    res.status(403).json({ error: err.message || "Unauthorized" })
  }
})

// Delete a comment
commentsRouter.delete("/:id", authenticate, requireAuth, async (req: Request, res: Response) => {
  const commentToDelete = await getCommentById(req.params.id as string, req.auth!.sub)
  if (!commentToDelete) return res.status(404).json({ error: "Comment not found" })

  const result = await deleteComment(req.params.id as string, req.auth!.sub, req.auth!.role === "admin")
  if (!result) return res.status(404).json({ error: "Comment not found or unauthorized" })

  if (result.deleted) {
    getIO().to(getRoom(commentToDelete)).emit("deleteComment", { id: req.params.id })
  } else if (result.comment) {
    getIO().to(getRoom(commentToDelete)).emit("updateComment", result.comment)
  }

  res.json({ success: true, deleted: result.deleted, comment: result.comment })
})
