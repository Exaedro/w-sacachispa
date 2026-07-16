"use client"

import Link from "next/link"
import { useMemo, useState, useEffect } from "react"
import { ArrowDownUp, BookOpen, ChevronLeft, ChevronRight, Check } from "lucide-react"
import type { Chapter } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth-provider"
import { api } from "@/lib/api-client"

export function ChapterList({ slug, chapters, itemsPerPage = 6 }: { slug: string; chapters: Chapter[], itemsPerPage?: number }) {
  const [desc, setDesc] = useState(true)
  const [page, setPage] = useState(1)
  const [readChapterIds, setReadChapterIds] = useState<string[]>([])
  const { user } = useAuth()

  // Load read chapters from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const local = JSON.parse(localStorage.getItem("sacachispa_read_chapters") || "[]")
      setReadChapterIds(local)
    } catch (e) {
      console.error("[chapter-list] Failed to read localStorage:", e)
    }
  }, [])

  const toggleRead = async (e: React.MouseEvent, chapterId: string) => {
    e.preventDefault()
    e.stopPropagation()

    const isRead = readChapterIds.includes(chapterId)
    const nextRead = isRead
      ? readChapterIds.filter((id) => id !== chapterId)
      : [...readChapterIds, chapterId]
    
    setReadChapterIds(nextRead)
    localStorage.setItem("sacachispa_read_chapters", JSON.stringify(nextRead))

    if (user) {
      try {
        if (isRead) {
          await api.unmarkChapterAsRead(chapterId)
        } else {
          await api.markChapterAsRead(chapterId)
        }
      } catch (err) {
        console.error("[chapter-list] Failed to toggle read state on server:", err)
      }
    }
  }

  const sorted = useMemo(() => {
    const copy = [...chapters]
    copy.sort((a, b) => (desc ? b.chapter_number - a.chapter_number : a.chapter_number - b.chapter_number))
    return copy
  }, [chapters, desc])

  const totalPages = Math.ceil(sorted.length / itemsPerPage)
  
  const currentChapters = useMemo(() => {
    const start = (page - 1) * itemsPerPage
    return sorted.slice(start, start + itemsPerPage)
  }, [sorted, page, itemsPerPage])

  if (chapters.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
        No chapters available yet.
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-lg font-bold">{chapters.length} Chapters</h2>
        <Button variant="secondary" size="sm" className="gap-2 cursor-pointer" onClick={() => { setDesc((d) => !d); setPage(1); }}>
          <ArrowDownUp className="size-4" />
          {desc ? "Newest first" : "Oldest first"}
        </Button>
      </div>

      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
        {currentChapters.map((ch) => {
          const isRead = readChapterIds.includes(ch.id)

          return (
            <li key={ch.id} className="relative flex items-center justify-between hover:bg-secondary transition-colors group/row">
              <Link
                href={`/series/${slug}/chapter/${ch.chapter_number}`}
                className="flex-1 flex items-center justify-between gap-3 px-4 py-3"
              >
                <span className="flex items-center gap-3">
                  <BookOpen className="size-4 text-muted-foreground" />
                  <span className={cn("font-medium transition-colors", isRead && "text-muted-foreground/60")}>
                    Chapter {ch.chapter_number}
                  </span>
                  {ch.title && (
                    <span className="text-sm text-muted-foreground truncate max-w-[180px] sm:max-w-xs">
                      {ch.title}
                    </span>
                  )}
                </span>
                <span className="text-xs text-muted-foreground mr-10" suppressHydrationWarning>
                  {new Date(ch.created_at).toLocaleDateString()}
                </span>
              </Link>

              {/* Read/Unread Checkmark Button */}
              <button
                onClick={(e) => toggleRead(e, ch.id)}
                className={cn(
                  "absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-md transition-all cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/50",
                  isRead 
                    ? "text-green-500 hover:text-green-600 bg-green-500/10 hover:bg-green-500/20" 
                    : "text-muted-foreground/30 hover:text-foreground hover:bg-muted opacity-0 group-hover/row:opacity-100"
                )}
                title={isRead ? "Mark as unread" : "Mark as read"}
              >
                <Check className="size-4 shrink-0" />
              </button>
            </li>
          )
        })}
      </ul>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            <ChevronLeft className="size-4 mr-1" /> Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            Next <ChevronRight className="size-4 ml-1" />
          </Button>
        </div>
      )}
    </div>
  )
}
