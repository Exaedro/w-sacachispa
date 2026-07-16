import { sql } from "../db"
import type { Comment, CommentAttachment, CommentActivity } from "../types"

const COMMENT_COLUMNS = sql`
  c.id, c.user_id, c.series_id, c.chapter_id, c.parent_id, c.content, c.created_at, c.updated_at,
  c.is_edited, c.deleted_by_admin,
  u.username as "user_username", u.profile_image_url as "user_profile_image_url", u.role as "user_role"
`

export interface CreateCommentInput {
  user_id: string
  series_id?: string
  chapter_id?: string
  parent_id?: string
  content: string
  attachments?: Omit<CommentAttachment, "id" | "comment_id" | "created_at">[]
}

export async function createComment(input: CreateCommentInput): Promise<Comment> {
  const commentId = await sql.begin(async (tx) => {
    const rows = await tx<Comment[]>`
      insert into comments (user_id, series_id, chapter_id, parent_id, content)
      values (
        ${input.user_id}, 
        ${input.series_id ?? null}, 
        ${input.chapter_id ?? null}, 
        ${input.parent_id ?? null}, 
        ${input.content}
      )
      returning id
    `
    const comment = rows[0]

    if (input.attachments && input.attachments.length > 0) {
      for (const att of input.attachments) {
        await tx`
          insert into comment_attachments (comment_id, url, x, y, width, height)
          values (${comment.id}, ${att.url}, ${att.x}, ${att.y}, ${att.width}, ${att.height})
        `
      }
    }

    return comment.id
  })

  return await getCommentById(commentId) as Comment
}

export async function getCommentById(id: string, userId?: string): Promise<Comment | null> {
  const rows = await sql<any[]>`
    select ${COMMENT_COLUMNS}
    from comments c
    join users u on c.user_id = u.id
    where c.id = ${id}::uuid
  `
  const row = rows[0]
  if (!row) return null

  const comment = mapCommentRow(row)
  comment.attachments = await getCommentAttachments(comment.id)
  comment.reactions = await getCommentReactionCounts(comment.id)
  if (userId) {
    comment.user_reaction = await getUserReaction(comment.id, userId)
  }

  return comment
}

export async function listComments(params: {
  seriesId?: string
  chapterId?: string
  parentId?: string
  userId?: string
  limit?: number
  offset?: number
  depth?: number
}): Promise<Comment[]> {
  const { seriesId, chapterId, parentId, userId, limit = 20, offset = 0, depth = 0 } = params

  const conditions = []
  if (seriesId) conditions.push(sql`c.series_id = ${seriesId}::uuid`)
  if (chapterId) conditions.push(sql`c.chapter_id = ${chapterId}::uuid`)
  if (parentId) {
    conditions.push(sql`c.parent_id = ${parentId}::uuid`)
  } else if (!seriesId && !chapterId) {
    // If no target, and no parent, something is wrong, but default to root comments if possible
  } else {
    conditions.push(sql`c.parent_id IS NULL`)
  }

  let where = sql``
  if (conditions.length > 0) {
    where = sql`where ${conditions.reduce((acc, c, i) => (i === 0 ? c : sql`${acc} and ${c}`))}`
  }

  const rows = await sql<any[]>`
    select ${COMMENT_COLUMNS},
      (select count(*)::int from comments r where r.parent_id = c.id) as reply_count,
      (select count(*)::int from comment_reactions cr where cr.comment_id = c.id and cr.reaction = '❤️') as likes_count
    from comments c
    join users u on c.user_id = u.id
    ${where}
    order by likes_count desc, c.created_at asc
    limit ${limit} offset ${offset}
  `

  const comments = rows.map(mapCommentRow)

  for (const comment of comments) {
    comment.attachments = await getCommentAttachments(comment.id)
    comment.reactions = await getCommentReactionCounts(comment.id)
    if (userId) {
      comment.user_reaction = await getUserReaction(comment.id, userId)
    }

    // Recursive fetching for replies
    if (depth > 0 && comment.reply_count! > 0) {
      comment.replies = await listComments({
        parentId: comment.id,
        userId,
        limit: 10, // Limit replies to 10 initially
        depth: depth - 1
      })
    }
  }

  return comments
}

export async function reactToComment(commentId: string, userId: string, reaction: string): Promise<void> {
  // Postgres doesn't support ON CONFLICT DO DELETE, so we check first
  const existing = await sql`
    select 1 from comment_reactions 
    where comment_id = ${commentId}::uuid and user_id = ${userId}::uuid and reaction = ${reaction}
  `
  if (existing.length > 0) {
    await sql`
      delete from comment_reactions 
      where comment_id = ${commentId}::uuid and user_id = ${userId}::uuid and reaction = ${reaction}
    `
  } else {
    await sql`
      insert into comment_reactions (comment_id, user_id, reaction)
      values (${commentId}::uuid, ${userId}::uuid, ${reaction})
    `
  }
}

export interface DeleteCommentResult {
  deleted: boolean
  comment?: Comment
}

export async function deleteComment(id: string, userId: string, isAdmin = false): Promise<DeleteCommentResult | null> {
  const comment = await getCommentById(id)
  if (!comment) return null

  if (comment.deleted_by_admin) {
    return { deleted: false, comment }
  }

  const isCommentByAdmin = comment.user?.role === "admin"

  if (isAdmin) {
    if (isCommentByAdmin) {
      // Hard delete if the comment was written by an admin
      const rows = await sql`delete from comments where id = ${id}::uuid returning id`
      return { deleted: rows.length > 0 }
    } else {
      // Soft delete if the comment was written by a regular user
      await sql.begin(async (tx) => {
        await tx`delete from comment_attachments where comment_id = ${id}::uuid`
        await tx`
          update comments
          set content = 'Comment deleted by an administrator',
              deleted_by_admin = true,
              updated_at = now()
          where id = ${id}::uuid
        `
      })
      const updated = await getCommentById(id)
      return { deleted: false, comment: updated || undefined }
    }
  } else {
    if (comment.user_id !== userId) return null
    const rows = await sql`delete from comments where id = ${id}::uuid returning id`
    return { deleted: rows.length > 0 }
  }
}

export interface UpdateCommentInput {
  content: string
  attachments?: Omit<CommentAttachment, "id" | "comment_id" | "created_at">[]
}

export async function updateComment(id: string, userId: string, input: UpdateCommentInput): Promise<Comment | null> {
  const comment = await getCommentById(id)
  if (!comment) return null

  if (comment.deleted_by_admin) {
    throw new Error("Comment was deleted by an admin and cannot be edited.")
  }

  if (comment.user_id !== userId) {
    throw new Error("Unauthorized to edit this comment.")
  }

  await sql.begin(async (tx) => {
    await tx`
      update comments
      set content = ${input.content},
          is_edited = true,
          updated_at = now()
      where id = ${id}::uuid
    `
    if (input.attachments) {
      await tx`delete from comment_attachments where comment_id = ${id}::uuid`
      if (input.attachments.length > 0) {
        for (const att of input.attachments) {
          await tx`
            insert into comment_attachments (comment_id, url, x, y, width, height)
            values (${id}::uuid, ${att.url}, ${att.x}, ${att.y}, ${att.width}, ${att.height})
          `
        }
      }
    }
  })

  return await getCommentById(id, userId)
}

// Helpers

function mapCommentRow(row: any): Comment {
  return {
    id: row.id,
    user_id: row.user_id,
    series_id: row.series_id,
    chapter_id: row.chapter_id,
    parent_id: row.parent_id,
    content: row.content,
    created_at: row.created_at,
    updated_at: row.updated_at,
    is_edited: row.is_edited ?? false,
    deleted_by_admin: row.deleted_by_admin ?? false,
    user: {
      username: row.user_username,
      profile_image_url: row.user_profile_image_url,
      role: row.user_role
    },
    reply_count: row.reply_count ?? 0
  }
}

async function getCommentAttachments(commentId: string): Promise<CommentAttachment[]> {
  return await sql<CommentAttachment[]>`
    select id, comment_id, url, x, y, width, height, created_at
    from comment_attachments
    where comment_id = ${commentId}::uuid
  `
}

async function getCommentReactionCounts(commentId: string): Promise<Record<string, number>> {
  const rows = await sql<{ reaction: string, count: number }[]>`
    select reaction, count(*)::int as count
    from comment_reactions
    where comment_id = ${commentId}::uuid
    group by reaction
  `
  const counts: Record<string, number> = {}
  for (const row of rows) {
    counts[row.reaction] = row.count
  }
  return counts
}

async function getUserReaction(commentId: string, userId: string): Promise<string | null> {
  const rows = await sql<{ reaction: string }[]>`
    select reaction from comment_reactions
    where comment_id = ${commentId}::uuid and user_id = ${userId}::uuid
    limit 1
  `
  return rows[0]?.reaction ?? null
}

export async function getUserRecentComments(userId: string, limit = 10): Promise<CommentActivity[]> {
  const rows = await sql<any[]>`
    select 
      c.id, 
      c.content, 
      c.created_at, 
      c.series_id, 
      c.chapter_id,
      s.title as series_title,
      s.slug as series_slug,
      ch.chapter_number::float as chapter_number,
      ch.title as chapter_title,
      sch.title as chapter_series_title,
      sch.slug as chapter_series_slug
    from comments c
    left join series s on c.series_id = s.id
    left join chapters ch on c.chapter_id = ch.id
    left join series sch on ch.series_id = sch.id
    where c.user_id = ${userId}::uuid
    order by c.created_at desc
    limit ${limit}
  `

  return rows.map((row) => {
    const isChapter = !!row.chapter_id
    return {
      id: row.id,
      content: row.content,
      created_at: row.created_at,
      target_type: isChapter ? "chapter" : "series",
      series_title: isChapter ? row.chapter_series_title : row.series_title,
      series_slug: isChapter ? row.chapter_series_slug : row.series_slug,
      chapter_number: isChapter ? row.chapter_number : null,
      chapter_title: isChapter ? row.chapter_title : null,
    }
  })
}

