"use client"

import Link from "next/link"
import { useEffect, useState, useRef } from "react"
import { Heart, Share2, Upload, Star, BookmarkPlus, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/components/auth-provider"
import { toast } from "sonner"
import { api } from "@/lib/api-client"

interface Props {
  seriesId: string
  title: string
  nextChapterNumber: number
}

const STATUS_LABELS: Record<string, string> = {
  to_read: "Plan to Read",
  reading: "Reading",
  completed: "Completed",
  dropped: "Dropped",
}

export function SeriesActions({ seriesId, title, nextChapterNumber }: Props) {
  const { user } = useAuth()
  const [favorite, setFavorite] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [rating, setRating] = useState<number | null>(null)
  const [hoverRating, setHoverRating] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [showStatusMenu, setShowStatusMenu] = useState(false)
  const statusRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    async function loadInteractions() {
      try {
        const data = await api.getSeriesInteraction(seriesId)
        if (active) {
          setFavorite(data.is_favorite)
          setStatus(data.status)
          setRating(data.rating)
        }
      } catch (err) {
        console.error("Failed to load interactions:", err)
      }
    }
    loadInteractions()
    return () => { active = false }
  }, [seriesId, user])

  // Close dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setShowStatusMenu(false)
      }
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [])

  async function handleToggleFavorite() {
    if (!user) { toast.error("Log in to like this series"); return }
    setLoading(true)
    try {
      const res = await api.updateSeriesInteraction(seriesId, { is_favorite: !favorite })
      setFavorite(res.is_favorite)
      toast.success(res.is_favorite ? "Added to favorites" : "Removed from favorites")
    } catch { toast.error("Failed to update") }
    finally { setLoading(false) }
  }

  async function handleStatusChange(newStatus: string | null) {
    if (!user) { toast.error("Log in to track this series"); return }
    setLoading(true)
    setShowStatusMenu(false)
    try {
      const res = await api.updateSeriesInteraction(seriesId, { status: newStatus })
      setStatus(res.status)
      toast.success(res.status ? `Tracking: ${STATUS_LABELS[res.status] || res.status}` : "Removed from list")
    } catch { toast.error("Failed to update status") }
    finally { setLoading(false) }
  }

  async function handleRate(value: number) {
    if (!user) { toast.error("Log in to rate this series"); return }
    setLoading(true)
    try {
      const newRating = value === rating ? null : value
      const res = await api.updateSeriesInteraction(seriesId, { rating: newRating })
      setRating(res.rating)
      toast.success(res.rating ? `Rated ${res.rating}/10` : "Rating cleared")
    } catch { toast.error("Failed to submit rating") }
    finally { setLoading(false) }
  }

  async function share() {
    const url = typeof window !== "undefined" ? window.location.href : ""
    if (navigator.share) {
      try { await navigator.share({ title, url }); return } catch {}
    }
    await navigator.clipboard.writeText(url)
    toast.success("Link copied to clipboard")
  }

  return (
    <div className="space-y-4">
      {/* Primary action row: Share + Admin */}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={share} variant="secondary" size="icon" aria-label="Share series" className="cursor-pointer shrink-0">
          <Share2 className="size-4" />
        </Button>
        {user?.role === "admin" && (
          <Button
            render={<Link href={`/admin/series/${seriesId}/chapters?chapter=${nextChapterNumber}`} />}
            variant="outline"
            className="gap-2"
          >
            <Upload className="size-4" />
            Upload Chapter
          </Button>
        )}
      </div>

      {/* Interaction strip: Like + Status + Rating */}
      {user && (
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Like pill */}
          <button
            onClick={handleToggleFavorite}
            disabled={loading}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              favorite
                ? "bg-rose-500/15 border-rose-500/30 text-rose-400 hover:bg-rose-500/25"
                : "bg-zinc-900/50 border-zinc-800 text-muted-foreground hover:border-zinc-700 hover:text-foreground"
            }`}
          >
            <Heart className={`size-3.5 ${favorite ? "fill-rose-400" : ""}`} />
            {favorite ? "Liked" : "Like"}
          </button>

          {/* Status pill with dropdown */}
          <div className="relative" ref={statusRef}>
            <button
              onClick={() => setShowStatusMenu(!showStatusMenu)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                status
                  ? "bg-primary/10 border-primary/30 text-primary hover:bg-primary/20"
                  : "bg-zinc-900/50 border-zinc-800 text-muted-foreground hover:border-zinc-700 hover:text-foreground"
              }`}
            >
              <BookmarkPlus className="size-3.5" />
              {status ? STATUS_LABELS[status] || status : "Add to List"}
              <ChevronDown className={`size-3 transition-transform ${showStatusMenu ? "rotate-180" : ""}`} />
            </button>
            {showStatusMenu && (
              <div className="absolute z-50 mt-1.5 left-0 min-w-[160px] bg-zinc-900 border border-zinc-800 rounded-lg shadow-xl py-1 animate-in fade-in slide-in-from-top-1 duration-150">
                {status && (
                  <button
                    onClick={() => handleStatusChange(null)}
                    className="w-full text-left px-3 py-1.5 text-xs text-red-400 hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    Remove from list
                  </button>
                )}
                {Object.entries(STATUS_LABELS).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => handleStatusChange(key)}
                    className={`w-full text-left px-3 py-1.5 text-xs hover:bg-zinc-800 transition-colors cursor-pointer ${
                      status === key ? "text-primary font-bold" : "text-foreground"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="hidden sm:block h-5 w-px bg-zinc-800" />

          {/* Star rating inline */}
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-muted-foreground font-medium mr-1 hidden sm:inline">
              {rating ? `${rating}/10` : "Rate"}
            </span>
            <div className="flex items-center">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((star) => {
                const filled = hoverRating !== null ? star <= hoverRating : rating !== null && star <= rating
                return (
                  <button
                    key={star}
                    onClick={() => handleRate(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(null)}
                    className="p-px transition-transform hover:scale-110 focus:outline-none cursor-pointer"
                    title={`${star}/10`}
                  >
                    <Star className={`size-3.5 transition-colors ${filled ? "text-amber-400 fill-amber-400" : "text-zinc-700 hover:text-zinc-500"}`} />
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
