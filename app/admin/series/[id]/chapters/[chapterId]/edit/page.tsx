"use client"

import { useEffect, useRef, useState, use } from "react"
import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import {
  ChevronLeft, Save, Loader2, Trash2,
  UploadCloud, GripVertical, X, ArrowUp, ArrowDown, Plus
} from "lucide-react"
import { api } from "@/lib/api-client"
import type { Chapter, Series } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

interface Props {
  params: Promise<{ id: string; chapterId: string }>
}

interface PageItem {
  id: string
  url: string
  isNew?: boolean
  file?: File
  preview?: string
}

// ─── Sortable Page List ─────────────────────────────────────────────────────

function SortablePageList({
  items,
  onReorder,
  onRemove,
}: {
  items: PageItem[]
  onReorder: (items: PageItem[]) => void
  onRemove: (id: string) => void
}) {
  const dragItem = useRef<number | null>(null)
  const dragOverItem = useRef<number | null>(null)

  function handleDragStart(index: number) {
    dragItem.current = index
  }
  function handleDragEnter(index: number) {
    dragOverItem.current = index
  }
  function handleDragEnd() {
    if (dragItem.current === null || dragOverItem.current === null) return
    if (dragItem.current === dragOverItem.current) return
    const next = [...items]
    const [moved] = next.splice(dragItem.current, 1)
    next.splice(dragOverItem.current, 0, moved)
    dragItem.current = null
    dragOverItem.current = null
    onReorder(next)
  }

  function moveUp(index: number) {
    if (index === 0) return
    const next = [...items]
    ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
    onReorder(next)
  }
  function moveDown(index: number) {
    if (index === items.length - 1) return
    const next = [...items]
    ;[next[index + 1], next[index]] = [next[index], next[index + 1]]
    onReorder(next)
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 max-h-[600px] overflow-y-auto pr-1">
      {items.map((item, index) => (
        <div
          key={item.id}
          draggable
          onDragStart={() => handleDragStart(index)}
          onDragEnter={() => handleDragEnter(index)}
          onDragEnd={handleDragEnd}
          onDragOver={(e) => e.preventDefault()}
          className={cn(
            "group relative flex flex-col rounded-lg border border-border bg-card overflow-hidden cursor-grab active:cursor-grabbing select-none",
            "hover:border-primary/50 hover:shadow-md transition-all duration-200",
            item.isNew && "border-emerald-500/40 bg-emerald-500/5"
          )}
        >
          {/* Page Image */}
          <div className="relative aspect-[2/3] w-full bg-muted overflow-hidden flex items-center justify-center">
            <Image
              src={item.preview || item.url}
              alt={`Page ${index + 1}`}
              fill
              className="object-cover group-hover:scale-[1.02] transition-transform duration-200"
              sizes="(max-width: 640px) 50vw, (max-width: 1280px) 33vw, 25vw"
              unoptimized
            />
            
            {/* Top Bar Overlay */}
            <div className="absolute top-2 top-2 left-2 right-2 flex items-center justify-between pointer-events-none">
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-background/80 backdrop-blur-sm text-xs font-mono font-bold text-primary border border-border">
                {index + 1}
              </span>
              
              {item.isNew && (
                <Badge className="bg-emerald-500 text-emerald-950 hover:bg-emerald-500 pointer-events-auto text-[10px] px-1 py-0">NEW</Badge>
              )}
            </div>

            {/* Drag Handle Icon on hover */}
            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
              <GripVertical className="size-8 text-white drop-shadow-md" />
            </div>
          </div>

          {/* Controls Bar */}
          <div className="flex items-center justify-between p-2 bg-muted/30 border-t border-border mt-auto">
            <span className="text-[10px] text-muted-foreground truncate max-w-[80px]">
              {item.file?.name || item.url.split("/").pop() || `page-${index + 1}`}
            </span>
            
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); moveUp(index) }}
                className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:pointer-events-none"
                disabled={index === 0}
                title="Move page up"
              >
                <ArrowUp className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); moveDown(index) }}
                className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:pointer-events-none"
                disabled={index === items.length - 1}
                title="Move page down"
              >
                <ArrowDown className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onRemove(item.id) }}
                className="rounded p-1 text-destructive hover:bg-destructive/10"
                title="Delete page"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Main Page ──────────────────────────────────────────────────────────────

export default function EditChapterPage({ params }: Props) {
  const { id: seriesId, chapterId } = use(params)
  const router = useRouter()

  const [series, setSeries] = useState<Series | null>(null)
  const [chapter, setChapter] = useState<Chapter | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Editable fields
  const [chapterTitle, setChapterTitle] = useState("")
  const [chapterNumber, setChapterNumber] = useState("")
  const [pageItems, setPageItems] = useState<PageItem[]>([])
  const [uploadProgress, setUploadProgress] = useState("")

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Load data
  useEffect(() => {
    async function fetchData() {
      try {
        const [seriesRes, chapterRes] = await Promise.all([
          api.getSeries(seriesId),
          fetch(`/api/chapters/${chapterId}`, {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("mv_token")}`,
            },
          }).then((r) => r.json()),
        ])
        setSeries(seriesRes.series)
        const ch = chapterRes.chapter as Chapter
        setChapter(ch)
        setChapterTitle(ch.title || "")
        setChapterNumber(String(ch.chapter_number))

        // Build page items from existing pages
        if (ch.source_type === "upload" && ch.pages?.length > 0) {
          setPageItems(
            ch.pages.map((url, i) => ({
              id: `existing-${i}-${url}`,
              url,
            }))
          )
        }
      } catch (err) {
        console.error(err)
        toast.error("Failed to load chapter data")
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [seriesId, chapterId])

  // Add new images
  function handleAddImages(files: File[]) {
    const sorted = [...files].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
    )
    const newItems: PageItem[] = sorted.map((f) => ({
      id: `new-${f.name}-${f.lastModified}-${Math.random()}`,
      url: "",
      isNew: true,
      file: f,
      preview: URL.createObjectURL(f),
    }))
    setPageItems((prev) => [...prev, ...newItems])
  }

  // Clean up preview URLs
  useEffect(() => {
    return () => {
      pageItems.forEach((p) => {
        if (p.preview) URL.revokeObjectURL(p.preview)
      })
    }
  }, [pageItems])

  async function handleSave() {
    if (!chapter) return
    setSaving(true)
    setUploadProgress("")

    try {
      // 1. Upload any new images
      const finalPages: string[] = []
      let newUploadIdx = 0
      const totalNew = pageItems.filter((p) => p.isNew).length

      for (const item of pageItems) {
        if (item.isNew && item.file) {
          newUploadIdx++
          setUploadProgress(`Uploading new image ${newUploadIdx} / ${totalNew}...`)
          const formData = new FormData()
          formData.append("file", item.file)
          formData.append("folder", `chapters/${seriesId}/${chapterNumber}`)
          const { publicUrl } = await api.uploadFileContent(formData)
          finalPages.push(publicUrl)
        } else {
          finalPages.push(item.url)
        }
      }

      // 2. Update chapter via PATCH
      setUploadProgress("Saving chapter...")
      await api.updateChapter(chapterId, {
        title: chapterTitle || null,
        chapter_number: Number(chapterNumber),
        pages: finalPages,
        page_count: finalPages.length,
      })

      // 3. Update local state — mark all as existing
      setPageItems(
        finalPages.map((url, i) => ({
          id: `existing-${i}-${url}`,
          url,
        }))
      )

      setUploadProgress("")
      toast.success("Chapter saved successfully!")
    } catch (err: any) {
      console.error(err)
      setUploadProgress("")
      toast.error(err.message || "Failed to save chapter")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex h-32 items-center justify-center text-muted-foreground">
        <Loader2 className="size-5 animate-spin mr-2" /> Loading...
      </div>
    )
  }

  if (!series || !chapter) {
    return <div className="text-center text-muted-foreground">Chapter not found.</div>
  }

  const isUpload = chapter.source_type === "upload"
  const hasChanges = true // Simplified — always allow save

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          render={<Link href={`/admin/series/${seriesId}/chapters`} />}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-tight">
            Edit Chapter {chapter.chapter_number}
          </h1>
          <p className="text-muted-foreground">{series.title}</p>
        </div>
        <Button onClick={handleSave} disabled={saving || !isUpload}>
          {saving ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              {uploadProgress || "Saving..."}
            </>
          ) : (
            <>
              <Save className="mr-2 size-4" />
              Save Changes
            </>
          )}
        </Button>
      </div>

      {!isUpload ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <p>This chapter uses Cubari/ImageChest as its source.</p>
            <p className="text-sm mt-1">Page editing is only available for uploaded chapters.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Edit Details */}
          <div className="lg:col-span-1 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Chapter Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-number">Chapter Number</Label>
                  <Input
                    id="edit-number"
                    type="number"
                    step="0.1"
                    value={chapterNumber}
                    onChange={(e) => setChapterNumber(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-title">Title (optional)</Label>
                  <Input
                    id="edit-title"
                    value={chapterTitle}
                    onChange={(e) => setChapterTitle(e.target.value)}
                    placeholder="e.g. The Beginning"
                  />
                </div>
                <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground space-y-1">
                  <p><strong>Source:</strong> {chapter.source_type}</p>
                  <p><strong>Pages:</strong> {pageItems.length}</p>
                  <p><strong>Created:</strong> {new Date(chapter.created_at).toLocaleDateString()}</p>
                </div>
              </CardContent>
            </Card>

            {/* Add more images */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Add More Images</CardTitle>
                <CardDescription>Images will be appended at the end. Reorder with drag & drop.</CardDescription>
              </CardHeader>
              <CardContent>
                <label className="flex flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border p-4 cursor-pointer hover:border-primary/50 transition-colors">
                  <UploadCloud className="size-7 text-muted-foreground" />
                  <span className="text-sm font-medium">Click to select images</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleAddImages(Array.from(e.target.files || []))}
                  />
                </label>
              </CardContent>
            </Card>
          </div>

          {/* Pages */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Pages</span>
                  <Badge variant="secondary">{pageItems.length} pages</Badge>
                </CardTitle>
                <CardDescription>
                  Drag and drop to reorder. Click ✕ to remove a page.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {pageItems.length === 0 ? (
                  <div className="flex h-32 flex-col items-center justify-center gap-2 text-muted-foreground">
                    <UploadCloud className="size-8 opacity-20" />
                    <p>No pages. Add images to get started.</p>
                  </div>
                ) : (
                  <SortablePageList
                    items={pageItems}
                    onReorder={setPageItems}
                    onRemove={(pid) =>
                      setPageItems((prev) => prev.filter((p) => p.id !== pid))
                    }
                  />
                )}

                {uploadProgress && (
                  <p className="mt-3 text-xs text-primary font-medium animate-pulse">
                    {uploadProgress}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
