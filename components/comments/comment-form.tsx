"use client"

import React, { useState, useRef, useCallback } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Send, X, Bold, Italic, Strikethrough, Code, EyeOff, ImagePlus, Loader2 } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"
import { getToken } from "@/lib/api-client"
import { toast } from "sonner"
import type { CommentAttachment } from "@/lib/types"

const MAX_IMAGES = 5

const commentSchema = z.object({
  content: z.string().min(1, "Write something...").max(5000),
})

interface AttachmentItem {
  id: string
  url: string
  x: number
  y: number
  width: number
  height: number
  preview?: string // local object URL for preview before upload resolves
}

interface CommentFormProps {
  parentId?: string
  seriesId?: string
  chapterId?: string
  onSubmit: (data: any) => Promise<void>
  onCancel?: () => void
  placeholder?: string
  autoFocus?: boolean
  initialContent?: string
  initialAttachments?: CommentAttachment[]
  submitLabel?: string
}

export function CommentForm({
  parentId,
  seriesId,
  chapterId,
  onSubmit,
  onCancel,
  placeholder = "Write a comment...",
  autoFocus = false,
  initialContent = "",
  initialAttachments = [],
  submitLabel = "Comment",
}: CommentFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [attachments, setAttachments] = useState<AttachmentItem[]>(() =>
    initialAttachments.map((att) => ({
      id: att.id,
      url: att.url,
      x: att.x,
      y: att.y,
      width: att.width,
      height: att.height
    }))
  )
  const [uploading, setUploading] = useState(false)
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { register, handleSubmit, reset, watch, setValue } = useForm({
    resolver: zodResolver(commentSchema),
    defaultValues: {
      content: initialContent
    }
  })

  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const { ref: hookFormRef, ...restRegister } = register("content")
  const content = watch("content")

  /* ---- Markdown toolbar ---- */
  const insertFormat = (prefix: string, suffix: string = prefix) => {
    const el = textareaRef.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const cur = content || ""
    const selected = cur.substring(start, end) || "text"
    const newVal = `${cur.substring(0, start)}${prefix}${selected}${suffix}${cur.substring(end)}`
    setValue("content", newVal, { shouldValidate: true, shouldDirty: true })
    setTimeout(() => {
      el.focus()
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length)
    }, 0)
  }

  /* ---- Image upload to Backblaze ---- */
  const uploadImages = useCallback(async (files: FileList | File[]) => {
    const arr = Array.from(files).filter((f) => f.type.startsWith("image/"))
    if (arr.length === 0) return

    const remaining = MAX_IMAGES - attachments.length
    if (remaining <= 0) {
      toast.error(`Maximum ${MAX_IMAGES} images per comment`)
      return
    }
    const toUpload = arr.slice(0, remaining)
    if (arr.length > remaining) toast.warning(`Only ${remaining} more image(s) will be uploaded (limit ${MAX_IMAGES})`)

    setUploading(true)
    const token = getToken()

    // Add placeholders immediately for instant feedback
    const placeholders: AttachmentItem[] = toUpload.map((f) => ({
      id: `tmp-${Math.random()}`,
      url: "",
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      preview: URL.createObjectURL(f),
    }))
    setAttachments((prev) => [...prev, ...placeholders])

    try {
      const results = await Promise.all(
        toUpload.map(async (file, i) => {
          const fd = new FormData()
          fd.append("file", file)
          const res = await fetch("/api/upload/comment-image", {
            method: "POST",
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            body: fd,
          })
          if (!res.ok) {
            const err = await res.json().catch(() => ({}))
            throw new Error(err.error || "Error uploading image")
          }
          const { publicUrl } = await res.json()
          return { id: placeholders[i].id, url: publicUrl }
        })
      )

      // Replace placeholders with real URLs
      setAttachments((prev) =>
        prev.map((att) => {
          const match = results.find((r) => r.id === att.id)
          return match ? { ...att, url: match.url } : att
        })
      )
    } catch (err: any) {
      toast.error(err.message || "Error uploading image")
      // Remove failed placeholders
      setAttachments((prev) => prev.filter((a) => !placeholders.find((p) => p.id === a.id)))
    } finally {
      setUploading(false)
    }
  }, [attachments.length])

  /* ---- Drop zone handlers ---- */
  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDraggingOver(false)
      if (e.dataTransfer.files.length) uploadImages(e.dataTransfer.files)
    },
    [uploadImages]
  )

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) uploadImages(e.target.files)
    e.target.value = ""
  }

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const att = prev.find((a) => a.id === id)
      if (att?.preview) URL.revokeObjectURL(att.preview)
      return prev.filter((a) => a.id !== id)
    })
  }

  /* ---- Canvas drag-to-position ---- */

  /* ---- Submit ---- */
  const onFormSubmit = async (data: any) => {
    const pending = attachments.filter((a) => !a.url)
    if (pending.length > 0) {
      toast.error("Wait for the images to finish uploading")
      return
    }
    setIsSubmitting(true)
    try {
      await onSubmit({
        ...data,
        parent_id: parentId,
        series_id: seriesId,
        chapter_id: chapterId,
        attachments: attachments.map(({ id, preview, ...rest }) => rest),
      })
      reset()
      attachments.forEach((a) => { if (a.preview) URL.revokeObjectURL(a.preview) })
      setAttachments([])
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-4">
      {/* Editor box */}
      <div
        className={cn(
          "relative rounded-lg border overflow-hidden bg-black/20 transition-all",
          isDraggingOver ? "border-indigo-500/80 ring-2 ring-indigo-500/30" : "border-white/10 focus-within:ring-1 focus-within:ring-white/20"
        )}
        onDragOver={(e) => { e.preventDefault(); setIsDraggingOver(true) }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={onDrop}
      >
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1 border-b border-white/10 p-2 bg-white/5">
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-white/50 hover:text-white" onClick={() => insertFormat("**")} title="Bold">
            <Bold size={13} />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-white/50 hover:text-white" onClick={() => insertFormat("*")} title="Italic">
            <Italic size={13} />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-white/50 hover:text-white" onClick={() => insertFormat("~~")} title="Strikethrough">
            <Strikethrough size={13} />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-white/50 hover:text-indigo-400" onClick={() => insertFormat("||")} title="Spoiler">
            <EyeOff size={13} />
          </Button>

          <div className="mx-1 h-4 w-px bg-white/10" />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn("h-7 w-7 text-white/50 hover:text-white", attachments.length >= MAX_IMAGES && "opacity-40 cursor-not-allowed")}
            onClick={() => attachments.length < MAX_IMAGES && fileInputRef.current?.click()}
            title={`Upload image (${attachments.length}/${MAX_IMAGES})`}
            disabled={uploading || attachments.length >= MAX_IMAGES}
          >
            {uploading ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />}
          </Button>
          {attachments.length > 0 && (
            <span className="text-[10px] text-white/30 ml-1">{attachments.length}/{MAX_IMAGES} img</span>
          )}
        </div>

        {/* Textarea */}
        <Textarea
          {...restRegister}
          ref={(e) => { hookFormRef(e); textareaRef.current = e }}
          placeholder={isDraggingOver ? "Drop image here..." : placeholder}
          autoFocus={autoFocus}
          className="min-h-[90px] resize-none border-none bg-transparent p-3 focus-visible:ring-0 text-sm shadow-none"
        />

        {/* Drag overlay */}
        <AnimatePresence>
          {isDraggingOver && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-indigo-900/40 flex items-center justify-center pointer-events-none z-10 rounded-lg"
            >
              <div className="flex flex-col items-center gap-2 text-indigo-300">
                <ImagePlus size={32} />
                <span className="text-sm font-semibold">Drop to upload</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Image gallery upload preview */}
      <AnimatePresence>
        {attachments.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="w-full flex gap-3 overflow-x-auto pb-2"
          >
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative group shrink-0 w-24 h-24 sm:w-32 sm:h-32 rounded-lg border border-white/10 bg-black/30 overflow-hidden"
              >
                {/* Uploading shimmer */}
                {!att.url && (
                  <div className="absolute inset-0 bg-white/5 animate-pulse flex items-center justify-center">
                    <Loader2 size={20} className="animate-spin text-white/40" />
                  </div>
                )}
                {(att.preview || att.url) && (
                  <img
                    src={att.preview || att.url}
                    alt="attachment"
                    className={cn("w-full h-full object-cover", !att.url && "opacity-50")}
                    draggable={false}
                  />
                )}
                <button
                  type="button"
                  onClick={() => removeAttachment(att.id)}
                  className="absolute top-1 right-1 h-6 w-6 rounded-full bg-black/60 text-white items-center justify-center shadow-lg hidden group-hover:flex transition-all hover:bg-red-500"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Actions row */}
      <div className="flex items-center justify-between">
        <p className="text-[10px] text-white/20">
          You can drop images into the editor · **bold** · *italic* · ||spoiler||
        </p>
        <div className="flex gap-2">
          {onCancel && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="text-white/60">
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            disabled={isSubmitting || uploading || !content?.trim()}
            className="bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20"
            size="sm"
          >
            {isSubmitting ? (
              <><Loader2 size={14} className="animate-spin mr-2" /> Saving...</>
            ) : (
              <>{submitLabel} <Send size={13} className="ml-2" /></>
            )}
          </Button>
        </div>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={onFileChange}
      />
    </form>
  )
}
