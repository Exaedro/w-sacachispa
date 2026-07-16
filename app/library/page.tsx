"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { Bookmark, Loader2 } from "lucide-react"
import { useAuth } from "@/components/auth-provider"
import { api } from "@/lib/api-client"
import { Button } from "@/components/ui/button"

export default function LibraryPage() {
  const { user, loading: authLoading } = useAuth()
  const [loading, setLoading] = useState(true)
  const [profileDetails, setProfileDetails] = useState<any>(null)
  const [expandedLists, setExpandedLists] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      setLoading(false)
      return
    }

    const fetchLibrary = async () => {
      try {
        const details = await api.getUserProfileDetails(user.username)
        setProfileDetails(details)
      } catch (err) {
        console.error("Failed to load library:", err)
      } finally {
        setLoading(false)
      }
    }

    fetchLibrary()
  }, [user, authLoading])

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 flex justify-center">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold mb-4">Please log in</h1>
        <Button render={<Link href="/login" />}>Log In</Button>
      </div>
    )
  }

  const watchlist = profileDetails?.watchlist || []
  const favorites = profileDetails?.favorites || []
  
  const readingList = watchlist.filter((x: any) => x.interaction_status === "reading")
  const toReadList = watchlist.filter((x: any) => x.interaction_status === "to_read")
  const completedList = watchlist.filter((x: any) => x.interaction_status === "completed")
  const droppedList = watchlist.filter((x: any) => x.interaction_status === "dropped")

  const hasAnyItems = favorites.length > 0 || watchlist.length > 0

  const toggleExpand = (listId: string) => {
    setExpandedLists(prev => ({ ...prev, [listId]: !prev[listId] }))
  }

  const renderMangaList = (title: string, listId: string, items: any[]) => {
    if (items.length === 0) return null
    
    const isExpanded = !!expandedLists[listId]
    const displayedItems = isExpanded ? items : items.slice(0, 6)
    
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-lg font-black tracking-tight text-white uppercase italic">
            {title} ({items.length})
          </h3>
          {items.length > 6 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs font-bold text-primary hover:text-primary/85 px-3 py-1 cursor-pointer transition-colors"
              onClick={() => toggleExpand(listId)}
            >
              {isExpanded ? "SHOW LESS" : `VIEW ALL (${items.length})`}
            </Button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
          {displayedItems.map((series: any) => (
            <Link 
              key={series.id} 
              href={`/series/${series.slug}`}
              className="group flex flex-col bg-zinc-900/30 border border-zinc-800/40 rounded-xl overflow-hidden hover:border-zinc-700/60 transition-all"
            >
              <div className="aspect-[2/3] w-full overflow-hidden bg-zinc-950 relative">
                {series.cover_image_url ? (
                  <img src={series.cover_image_url} alt={series.title} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-tr from-zinc-900 to-zinc-950" />
                )}
                {series.interaction_status && (
                  <span className="absolute bottom-2 left-2 text-[9px] font-bold bg-zinc-950/80 text-primary border border-primary/20 px-2 py-0.5 rounded-full uppercase">
                    {series.interaction_status.replace("_", " ")}
                  </span>
                )}
              </div>
              <div className="p-3">
                <h4 className="text-xs font-bold text-white line-clamp-1">{series.title}</h4>
                <p className="text-[10px] text-muted-foreground mt-0.5 capitalize">{series.type}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">
      <div className="flex items-center gap-3 border-b border-border/40 pb-4">
        <Bookmark className="size-6 text-primary" />
        <h1 className="font-heading text-3xl font-black text-white tracking-tight uppercase italic">
          My Library
        </h1>
      </div>

      {!hasAnyItems ? (
        <div className="text-center py-16 border border-dashed border-zinc-800/60 rounded-2xl bg-zinc-900/10">
          <Bookmark className="size-12 text-muted-foreground mx-auto mb-4 opacity-50" />
          <p className="text-sm text-muted-foreground italic">You haven't added any series to your lists or favorites yet.</p>
          <Button className="mt-6" render={<Link href="/browse" />}>
            Browse Series
          </Button>
        </div>
      ) : (
        <div className="space-y-8">
          {renderMangaList("My Favorites", "favorites", favorites)}
          {renderMangaList("Reading", "reading", readingList)}
          {renderMangaList("Plan to Read", "to_read", toReadList)}
          {renderMangaList("Completed", "completed", completedList)}
          {renderMangaList("Dropped", "dropped", droppedList)}
        </div>
      )}
    </div>
  )
}
