"use client"

import { useEffect } from "react"
import { useAuth } from "@/components/auth-provider"
import { api, ApiClientError } from "@/lib/api-client"

export function ReadHistorySync() {
  const { user } = useAuth()

  useEffect(() => {
    if (!user) return

    async function syncHistory() {
      try {
        const { chapterIds } = await api.getReadChapters()
        if (chapterIds && Array.isArray(chapterIds)) {
          const local: string[] = JSON.parse(localStorage.getItem("sacachispa_read_chapters") || "[]")
          
          // Merge local and server history
          const merged = Array.from(new Set([...local, ...chapterIds]))
          localStorage.setItem("sacachispa_read_chapters", JSON.stringify(merged))

          // Sync any local-only guest reads to database in background
          const unsynced = local.filter((id) => !chapterIds.includes(id))
          const failedIds: string[] = []
          for (const id of unsynced) {
            try {
              await api.markChapterAsRead(id)
            } catch (err: any) {
              console.error(`[sync] Failed to upload reading mark for chapter ${id}:`, err)
              if (err instanceof ApiClientError && err.status === 404) {
                failedIds.push(id)
              }
            }
          }

          if (failedIds.length > 0) {
            const currentLocal: string[] = JSON.parse(localStorage.getItem("sacachispa_read_chapters") || "[]")
            const cleaned = currentLocal.filter((id) => !failedIds.includes(id))
            localStorage.setItem("sacachispa_read_chapters", JSON.stringify(cleaned))
          }
        }
      } catch (err) {
        console.error("[sync] Failed to sync read history with server:", err)
      }
    }

    syncHistory()
  }, [user])

  return null
}
