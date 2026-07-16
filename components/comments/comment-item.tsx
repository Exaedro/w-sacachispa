"use client"

import React, { useState, useEffect } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Heart, Reply, Trash2, X, Pencil } from "lucide-react"
import { MarkdownRenderer } from "./markdown-renderer"
import { CommentForm } from "./comment-form"
import type { Comment, CommentAttachment } from "@/lib/types"
import { cn } from "@/lib/utils"
import { motion, AnimatePresence } from "framer-motion"

interface CommentItemProps {
  comment: Comment
  onReply: (data: any) => Promise<void>
  onReact: (commentId: string, reaction: string) => Promise<void>
  onDelete: (commentId: string) => Promise<void>
  onEdit?: (commentId: string, data: any) => Promise<void>
  onLoadMoreReplies?: (commentId: string, offset: number) => Promise<void>
  currentUserId?: string
  currentUserRole?: string
  depth?: number
}

/** Full-screen lightbox for a single image */
function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const originalStyle = window.getComputedStyle(document.body).overflow
    document.body.style.overflow = "hidden"
    return () => { document.body.style.overflow = originalStyle }
  }, [])

  if (!mounted) return null
  
  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.img
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.85, opacity: 0 }}
        src={src}
        alt="Attachment full size"
        className="max-h-[90vh] max-w-[90vw] rounded-xl shadow-2xl object-contain"
        onClick={(e) => e.stopPropagation()}
        draggable={false}
      />
      <button
        onClick={onClose}
        className="absolute top-4 right-4 h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
      >
        <X size={18} />
      </button>
    </motion.div>,
    document.body
  )
}

/** Grid of attachments — natural aspect ratio, bounded width, clickable for lightbox */
function AttachmentGrid({ attachments }: { attachments: CommentAttachment[] }) {
  const [lightbox, setLightbox] = useState<string | null>(null)

  if (!attachments || attachments.length === 0) return null

  return (
    <>
      <div className={cn(
        "mt-3 gap-2",
        attachments.length === 1 ? "flex" : "grid grid-cols-2"
      )}>
        {attachments.map((att) => (
          <button
            key={att.id}
            type="button"
            onClick={() => setLightbox(att.url)}
            className="group relative overflow-hidden rounded-lg border border-white/10 bg-black/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 transition-all hover:border-white/30"
            style={{ maxWidth: attachments.length === 1 ? "420px" : undefined }}
          >
            <img
              src={att.url}
              alt="attachment"
              className="w-full h-auto max-h-[360px] object-contain transition-transform group-hover:scale-[1.02]"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors rounded-lg" />
          </button>
        ))}
      </div>

      <AnimatePresence>
        {lightbox && (
          <Lightbox src={lightbox} onClose={() => setLightbox(null)} />
        )}
      </AnimatePresence>
    </>
  )
}

export function CommentItem({ 
  comment, 
  onReply, 
  onReact, 
  onDelete, 
  onEdit,
  onLoadMoreReplies,
  currentUserId,
  currentUserRole,
  depth = 0 
}: CommentItemProps) {
  const [isReplying, setIsReplying] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [showReplies, setShowReplies] = useState(true)
  const [isLoadingReplies, setIsLoadingReplies] = useState(false)
  const [isReacting, setIsReacting] = useState(false)

  const isAuthor = currentUserId === comment.user_id
  const isAdmin = currentUserRole === "admin"
  const canDelete = (isAuthor || isAdmin) && !comment.deleted_by_admin
  const canEdit = isAuthor && !comment.deleted_by_admin
  const showActions = !comment.deleted_by_admin

  const hasProfileImage = !!comment.user?.profile_image_url
  const initials = comment.user?.username?.slice(0, 2).toUpperCase() || "U"

  const handleReplySubmit = async (data: any) => {
    await onReply(data)
    setIsReplying(false)
    setShowReplies(true)
  }

  const handleReact = async (reaction: string) => {
    if (isReacting) return
    setIsReacting(true)
    try {
      await onReact(comment.id, reaction)
    } finally {
      setIsReacting(false)
    }
  }

  const reactionsCount = Object.values(comment.reactions || {}).reduce((a, b) => a + b, 0)

  return (
    <div className={cn("group/item relative", depth > 0 && "ml-4 pl-4 border-l border-white/10")}>
      <div className="flex gap-3 py-4">
        <Link href={`/user/${comment.user?.username}`} className="block select-none">
          <Avatar className="h-9 w-9 shrink-0 border border-white/10 ring-2 ring-black/50">
            {hasProfileImage ? (
              <AvatarImage src={comment.user?.profile_image_url!} alt={comment.user?.username} />
            ) : (
              <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white text-xs font-bold">
                {initials}
              </AvatarFallback>
            )}
          </Avatar>
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Link 
                href={`/user/${comment.user?.username}`}
                className="font-bold text-white hover:text-indigo-400 transition-colors text-sm"
              >
                {comment.user?.username}
              </Link>

              <span className="text-xs text-white/40 flex items-center gap-1.5">
                {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                {comment.is_edited && (
                  <span className="text-[10px] text-indigo-400 font-medium select-none bg-indigo-500/10 px-1.5 py-0.5 rounded">
                    &lt;edited&gt;
                  </span>
                )}
              </span>
            </div>
            
            <div className="flex items-center gap-1 opacity-0 group-hover/item:opacity-100 transition-opacity">
              {canEdit && (
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-7 w-7 text-white/40 hover:text-indigo-400 hover:bg-indigo-500/10"
                  onClick={() => setIsEditing(true)}
                >
                  <Pencil size={13} />
                </Button>
              )}
              {canDelete && (
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-7 w-7 text-white/40 hover:text-red-400 hover:bg-red-500/10"
                  onClick={() => onDelete(comment.id)}
                >
                  <Trash2 size={13} />
                </Button>
              )}
            </div>
          </div>

          <div className="pt-1">
            {isEditing ? (
              <div className="mt-2">
                <CommentForm
                  initialContent={comment.content}
                  initialAttachments={comment.attachments}
                  submitLabel="Save"
                  onSubmit={async (data) => {
                    if (onEdit) {
                      await onEdit(comment.id, data)
                    }
                    setIsEditing(false)
                  }}
                  onCancel={() => setIsEditing(false)}
                />
              </div>
            ) : (
              <>
                <MarkdownRenderer content={comment.content} />

                {/* Attachments — natural aspect ratio grid */}
                {comment.attachments && comment.attachments.length > 0 && (
                  <AttachmentGrid attachments={comment.attachments} />
                )}
              </>
            )}
          </div>

          {showActions && (
            <div className="flex items-center gap-4 text-xs mt-2">
              <button 
                onClick={() => handleReact("❤️")}
                disabled={isReacting || !currentUserId}
                className={cn(
                  "flex items-center gap-1.5 transition-all",
                  !currentUserId ? "text-white/20 cursor-default" :
                  comment.user_reaction === "❤️" 
                    ? "text-red-500 scale-110" 
                    : "text-white/40 hover:text-red-400"
                )}
              >
                <Heart 
                  size={13} 
                  className={cn("transition-all", comment.user_reaction === "❤️" && "fill-current")} 
                />
                <span>{reactionsCount > 0 ? reactionsCount : "Like"}</span>
              </button>

              <button 
                onClick={() => setIsReplying(!isReplying)}
                className={cn(
                  "flex items-center gap-1.5 transition-colors",
                  isReplying ? "text-indigo-400" : "text-white/40 hover:text-indigo-400"
                )}
              >
                <Reply size={13} />
                <span>Reply</span>
              </button>

              {comment.reply_count! > 0 && depth < 3 && (
                <button 
                  onClick={() => setShowReplies(!showReplies)}
                  className="text-white/40 hover:text-white transition-colors"
                >
                  {showReplies ? "Hide replies" : `View ${comment.reply_count} replies`}
                </button>
              )}
            </div>
          )}

          <AnimatePresence>
            {isReplying && showActions && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden mt-3"
              >
                <CommentForm
                  parentId={comment.id}
                  autoFocus
                  onSubmit={handleReplySubmit}
                  onCancel={() => setIsReplying(false)}
                  placeholder={`Replying to @${comment.user?.username}...`}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Replies */}
      {showReplies && comment.replies && comment.replies.length > 0 && (
        <div className="space-y-1">
          {comment.replies.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              onReply={onReply}
              onReact={onReact}
              onDelete={onDelete}
              onEdit={onEdit}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              depth={depth + 1}
            />
          ))}
          
          {comment.reply_count! > comment.replies.length && (
            <div className="ml-8 py-2">
              <Button
                variant="ghost"
                size="sm"
                className="text-white/40 hover:text-white text-xs h-auto py-1"
                onClick={() => onLoadMoreReplies?.(comment.id, comment.replies!.length)}
                disabled={isLoadingReplies}
              >
                {isLoadingReplies ? "Loading..." : "Load more replies..."}
              </Button>
            </div>
          )}
        </div>
      )}
      
      {depth >= 2 && comment.reply_count! > 0 && !showReplies && (
        <div className="ml-8 py-2">
          <Button
            variant="outline"
            size="sm"
            className="border-white/10 bg-white/5 text-white/40 hover:text-white text-xs"
            onClick={() => setShowReplies(true)}
          >
            View nested replies ({comment.reply_count})
          </Button>
        </div>
      )}
    </div>
  )
}
