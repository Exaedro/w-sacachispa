"use client"

import React, { useEffect, useState } from "react"
import { CommentForm } from "./comment-form"
import { CommentItem } from "./comment-item"
import type { Comment } from "@/lib/types"
import { toast } from "sonner"
import { MessageSquareOff } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { useAuth } from "@/components/auth-provider"
import { getToken } from "@/lib/api-client"
import { useWebsockets } from "@/hooks/use-websockets"

interface CommentSectionProps {
  seriesId?: string
  chapterId?: string
}

export function CommentSection({ seriesId, chapterId }: CommentSectionProps) {
  const { user } = useAuth()
  const currentUserId = user?.id
  const [comments, setComments] = useState<Comment[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const roomId = seriesId ? `series-${seriesId}` : chapterId ? `chapter-${chapterId}` : undefined
  const socket = useWebsockets(roomId)

  useEffect(() => {
    if (!socket) return

    const handleNewComment = (newComment: Comment) => {
      setComments((prev: Comment[]) => {
        // Prevent adding duplicate if we are the ones who created it and already added to state locally
        if (existsInTree(prev, newComment.id)) return prev

        if (newComment.parent_id) {
          return updateReplies(prev, newComment.parent_id, newComment)
        } else {
          return [newComment, ...prev]
        }
      })
    }

    const handleUpdateComment = (updatedComment: Comment) => {
      setComments((prev: Comment[]) => updateCommentInTree(prev, updatedComment.id, updatedComment))
    }

    const handleDeleteComment = ({ id }: { id: string }) => {
      setComments((prev: Comment[]) => removeCommentFromTree(prev, id))
    }

    socket.on("newComment", handleNewComment)
    socket.on("updateComment", handleUpdateComment)
    socket.on("deleteComment", handleDeleteComment)

    return () => {
      socket.off("newComment", handleNewComment)
      socket.off("updateComment", handleUpdateComment)
      socket.off("deleteComment", handleDeleteComment)
    }
  }, [socket])

  useEffect(() => {
    fetchComments()
  }, [seriesId, chapterId])

  const fetchComments = async () => {
    setIsLoading(true)
    try {
      const endpoint = seriesId 
        ? `/api/comments/series/${seriesId}` 
        : `/api/comments/chapter/${chapterId}`
      const res = await fetch(endpoint, {
        headers: { ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) }
      })
      if (res.ok) {
        const data = await res.json()
        setComments(data)
      }
    } catch (err) {
      console.error("Failed to fetch comments:", err)
    } finally {
      setIsLoading(false)
    }
  }

  const handlePostComment = async (data: any) => {
    if (!currentUserId) {
      toast.error("You must be logged in to comment")
      return
    }

    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {})
        },
        body: JSON.stringify({
          ...data,
          series_id: seriesId,
          chapter_id: chapterId
        })
      })

      if (res.ok) {
        const newComment = await res.json()
        setComments((prev: Comment[]) => {
          if (existsInTree(prev, newComment.id)) return prev
          
          if (data.parent_id) {
            // Add to replies of parent
            return updateReplies(prev, data.parent_id, newComment)
          } else {
            // Add to top level
            return [newComment, ...prev]
          }
        })
        toast.success("Comment posted")
      } else {
        toast.error("Error posting comment")
      }
    } catch (err) {
      toast.error("Network error")
    }
  }

  const handleReact = async (commentId: string, reaction: string) => {
    if (!currentUserId) {
      toast.error("Log in to react")
      return
    }

    try {
      const res = await fetch(`/api/comments/${commentId}/react`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {})
        },
        body: JSON.stringify({ reaction })
      })

      if (res.ok) {
        const data = await res.json()
        setComments((prev: Comment[]) => updateCommentInTree(prev, commentId, { 
          reactions: data.reactions,
          user_reaction: data.user_reaction
        }))
      }
    } catch (err) {
      console.error(err)
    }
  }

  const handleDelete = async (commentId: string) => {
    if (!confirm("Are you sure you want to delete this comment?")) return

    try {
      const res = await fetch(`/api/comments/${commentId}`, {
        method: "DELETE",
        headers: { ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) }
      })
      if (res.ok) {
        const result = await res.json()
        if (result.deleted) {
          setComments((prev: Comment[]) => removeCommentFromTree(prev, commentId))
          toast.success("Comment deleted")
        } else if (result.comment) {
          setComments((prev: Comment[]) => updateCommentInTree(prev, commentId, result.comment))
          toast.success("Comment moderated")
        }
      }
    } catch (err) {
      toast.error("Error deleting")
    }
  }

  const handleEdit = async (commentId: string, data: any) => {
    try {
      const res = await fetch(`/api/comments/${commentId}`, {
        method: "PUT",
        headers: { 
          "Content-Type": "application/json",
          ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {})
        },
        body: JSON.stringify(data)
      })
      if (res.ok) {
        const updated = await res.json()
        setComments((prev: Comment[]) => updateCommentInTree(prev, commentId, updated))
        toast.success("Comment updated")
      } else {
        const err = await res.json()
        toast.error(err.error || "Error editing comment")
      }
    } catch (err) {
      toast.error("Network error")
    }
  }

  const handleLoadMoreReplies = async (commentId: string, offset: number) => {
    try {
      const res = await fetch(`/api/comments/${commentId}/replies?offset=${offset}`, {
        headers: { ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) }
      })
      if (res.ok) {
        const newReplies = await res.json()
        setComments((prev: Comment[]) => appendReplies(prev, commentId, newReplies))
      }
    } catch (err) {
      console.error(err)
    }
  }

  // Tree helper functions
  const existsInTree = (tree: Comment[], id: string): boolean => {
    return tree.some(c => c.id === id || (c.replies && existsInTree(c.replies, id)))
  }

  const updateReplies = (tree: Comment[], parentId: string, newReply: Comment): Comment[] => {
    return tree.map(c => {
      if (c.id === parentId) {
        return {
          ...c,
          replies: [...(c.replies || []), newReply],
          reply_count: (c.reply_count || 0) + 1
        }
      }
      if (c.replies) {
        return { ...c, replies: updateReplies(c.replies, parentId, newReply) }
      }
      return c
    })
  }

  const updateCommentInTree = (tree: Comment[], id: string, updates: Partial<Comment>): Comment[] => {
    return tree.map(c => {
      if (c.id === id) return { ...c, ...updates }
      if (c.replies) return { ...c, replies: updateCommentInTree(c.replies, id, updates) }
      return c
    })
  }

  const removeCommentFromTree = (tree: Comment[], id: string): Comment[] => {
    return tree.filter(c => c.id !== id).map(c => {
      if (c.replies) return { ...c, replies: removeCommentFromTree(c.replies, id) }
      return c
    })
  }

  const appendReplies = (tree: Comment[], id: string, newReplies: Comment[]): Comment[] => {
    return tree.map(c => {
      if (c.id === id) {
        return { ...c, replies: [...(c.replies || []), ...newReplies] }
      }
      if (c.replies) return { ...c, replies: appendReplies(c.replies, id, newReplies) }
      return c
    })
  }

  if (process.env.NEXT_PUBLIC_ENABLE_COMMENTS === "false") {
    return (
      <div className="w-full max-w-4xl mx-auto space-y-8 bg-black/20 p-6 rounded-3xl border border-white/5 backdrop-blur-xl flex flex-col items-center justify-center py-12">
        <MessageSquareOff size={48} className="mb-4 opacity-50 text-white/20" />
        <h2 className="text-xl font-bold text-white/50">Comments are disabled</h2>
      </div>
    )
  }

  return (
    <div className="w-full max-w-4xl mx-auto space-y-8 bg-black/20 p-6 rounded-3xl border border-white/5 backdrop-blur-xl">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-black text-white flex items-center gap-2">
          Comments
          <span className="text-xs bg-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded-full font-bold">
            {comments.length}
          </span>
        </h2>
      </div>

      <CommentForm 
        seriesId={seriesId} 
        chapterId={chapterId} 
        onSubmit={handlePostComment} 
      />

      <div className="space-y-2 mt-8">
        <AnimatePresence mode="popLayout">
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="flex gap-3 animate-pulse">
                  <div className="h-10 w-10 rounded-full bg-white/5" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/4 rounded bg-white/5" />
                    <div className="h-20 w-full rounded bg-white/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : comments.length > 0 ? (
            comments.map((comment) => (
              <motion.div
                key={comment.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.3 }}
              >
                <CommentItem
                  comment={comment}
                  onReply={handlePostComment}
                  onReact={handleReact}
                  onDelete={handleDelete}
                  onEdit={handleEdit}
                  onLoadMoreReplies={handleLoadMoreReplies}
                  currentUserId={currentUserId}
                  currentUserRole={user?.role}
                />
              </motion.div>
            ))
          ) : (
            <div className="py-12 flex flex-col items-center justify-center text-white/20">
              <MessageSquareOff size={48} className="mb-4 opacity-50" />
              <p className="font-medium">No comments yet. Be the first!</p>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
