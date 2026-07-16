"use client"

import { useEffect, useRef, useState, use } from "react"
import Link from "next/link"
import Image from "next/image"
import {
  ChevronLeft, Plus, Trash2, ExternalLink, Loader2, BookOpen,
  UploadCloud, Images, GripVertical, X, ArrowUp, ArrowDown, Edit2, Download
} from "lucide-react"
import { api, getToken } from "@/lib/api-client"
import type { Chapter, Series } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface Props {
  params: Promise<{ id: string }>
}

interface FileItem {
  id: string
  file: File
  preview: string
}

function SortableImageList({
  items,
  onReorder,
  onRemove,
}: {
  items: FileItem[]
  onReorder: (items: FileItem[]) => void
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
    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
      {items.map((item, index) => (
        <div
          key={item.id}
          draggable
          onDragStart={() => handleDragStart(index)}
          onDragEnter={() => handleDragEnter(index)}
          onDragEnd={handleDragEnd}
          onDragOver={(e) => e.preventDefault()}
          className={cn(
            "flex items-center gap-2 rounded-lg border border-border bg-card p-1.5 cursor-grab active:cursor-grabbing select-none",
            "hover:border-primary/40 transition-colors"
          )}
        >
          <GripVertical className="size-4 shrink-0 text-muted-foreground" />
          <div className="relative size-10 shrink-0 overflow-hidden rounded border bg-muted">
            <Image src={item.preview} alt="" fill className="object-cover" sizes="40px" />
          </div>
          <span className="flex-1 truncate text-xs text-muted-foreground">
            <span className="mr-1.5 font-mono text-[10px] text-primary">{index + 1}.</span>
            {item.file.name}
          </span>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => moveUp(index)}
              className="rounded p-0.5 hover:bg-muted disabled:opacity-30"
              disabled={index === 0}
            >
              <ArrowUp className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => moveDown(index)}
              className="rounded p-0.5 hover:bg-muted disabled:opacity-30"
              disabled={index === items.length - 1}
            >
              <ArrowDown className="size-3" />
            </button>
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              className="rounded p-0.5 hover:bg-destructive/10 text-destructive"
            >
              <X className="size-3" />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function AdminChaptersPage({ params }: Props) {
  const { id } = use(params)
  const [series, setSeries] = useState<Series | null>(null)
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [sourceType, setSourceType] = useState<"upload" | "imagechest">("upload")

  // Shared fields
  const [chapterNumber, setChapterNumber] = useState("")
  const [chapterTitle, setChapterTitle] = useState("")

  // Upload-mode
  const [fileItems, setFileItems] = useState<FileItem[]>([])
  const [uploadProgress, setUploadProgress] = useState<string>("")

  // Imagechest-mode
  const [galleryId, setGalleryId] = useState("")

  const [uploadedChapterLink, setUploadedChapterLink] = useState<string | null>(null)
  const [showLinkModal, setShowLinkModal] = useState(false)

  useEffect(() => {
    async function fetchData() {
      try {
        const data = await api.getSeries(id)
        setSeries(data.series)
        setChapters(data.series.chapters || [])
      } catch (err) {
        console.error(err)
        toast.error("Failed to load chapters")
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [id])

  function handleFilesSelected(files: File[]) {
    // Sort numerically by filename, then build FileItems with local previews
    const sorted = [...files].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
    )
    const items: FileItem[] = sorted.map((f) => ({
      id: `${f.name}-${f.lastModified}`,
      file: f,
      preview: URL.createObjectURL(f),
    }))
    setFileItems(items)
  }

  // Revoke old preview URLs when component unmounts
  useEffect(() => {
    return () => fileItems.forEach((i) => URL.revokeObjectURL(i.preview))
  }, [fileItems])

  async function uploadFile(file: File, index: number, total: number): Promise<string> {
    setUploadProgress(`Uploading image ${index + 1} / ${total}...`)
    const formData = new FormData()
    formData.append("file", file)
    formData.append("folder", `chapters/${id}/${chapterNumber}`)
    const { publicUrl } = await api.uploadFileContent(formData)
    return publicUrl
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!chapterNumber) return
    setAdding(true)
    setUploadProgress("")

    try {
      let payload: Record<string, unknown>

      if (sourceType === "upload") {
        if (fileItems.length === 0) {
          toast.error("Please select at least one image to upload.")
          setAdding(false)
          return
        }

        // Upload in the exact order from fileItems
        const pages: string[] = []
        for (let i = 0; i < fileItems.length; i++) {
          const url = await uploadFile(fileItems[i].file, i, fileItems.length)
          pages.push(url)
        }
        setUploadProgress("Saving chapter...")
        payload = {
          chapter_number: Number(chapterNumber),
          title: chapterTitle || null,
          source_type: "upload",
          pages,
          page_count: pages.length,
        }
      } else {
        payload = {
          chapter_number: Number(chapterNumber),
          title: chapterTitle || null,
          imagechest_gallery_id: galleryId,
          source_type: "imagechest",
          page_count: 0,
        }
      }

      const { chapter } = await api.createChapter(id, payload)

      setChapters((prev) => {
        const existingIdx = prev.findIndex((c) => c.chapter_number === chapter.chapter_number)
        const next = [...prev]
        if (existingIdx > -1) next[existingIdx] = chapter
        else next.push(chapter)
        return next.sort((a, b) => b.chapter_number - a.chapter_number)
      })

      setChapterNumber((Number(chapterNumber) + 1).toString())
      setChapterTitle("")
      setGalleryId("")
      setFileItems([])
      setUploadProgress("")
      toast.success("Chapter added")

      const chLink = `${window.location.origin}/series/${series?.slug}/chapter/${chapter.chapter_number}`
      setUploadedChapterLink(chLink)
      setShowLinkModal(true)
    } catch (err: any) {
      console.error(err)
      setUploadProgress("")
      toast.error(err.message || "Failed to add chapter")
    } finally {
      setAdding(false)
    }
  }

  async function deleteChapter(chapterId: string) {
    if (!confirm("Delete this chapter and all its B2 images permanently? This cannot be undone.")) return
    try {
      await api.deleteChapter(chapterId)
      setChapters((prev) => prev.filter((c) => c.id !== chapterId))
      toast.success("Chapter deleted")
    } catch (err) {
      console.error(err)
      toast.error("Failed to delete chapter")
    }
  }

  if (loading) {
    return <div className="flex h-32 items-center justify-center text-muted-foreground">Loading...</div>
  }

  if (!series) {
    return <div className="text-center text-muted-foreground">Series not found.</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" render={<Link href="/admin/series" />}>
          <ChevronLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{series.title}</h1>
          <p className="text-muted-foreground">Manage chapters for this series.</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Add Chapter Form */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Add / Replace Chapter</CardTitle>
              <CardDescription>
                Same chapter number = replaces existing. B2 upload overwrites files.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="number">Chapter #</Label>
                    <Input
                      id="number"
                      type="number"
                      step="0.1"
                      required
                      value={chapterNumber}
                      onChange={(e) => setChapterNumber(e.target.value)}
                      placeholder="e.g. 1"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="title">Title</Label>
                    <Input
                      id="title"
                      value={chapterTitle}
                      onChange={(e) => setChapterTitle(e.target.value)}
                      placeholder="Optional"
                    />
                  </div>
                </div>

                <Tabs value={sourceType} onValueChange={(v) => setSourceType(v as any)}>
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="upload">
                      <UploadCloud className="mr-1.5 size-3.5" />
                      Upload Images
                    </TabsTrigger>
                    <TabsTrigger value="imagechest">
                      <Images className="mr-1.5 size-3.5" />
                      Cubari / ImageChest
                    </TabsTrigger>
                  </TabsList>

                  {/* --- Direct Upload --- */}
                  <TabsContent value="upload" className="space-y-3 pt-1">
                    <label className="flex flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border p-4 cursor-pointer hover:border-primary/50 transition-colors">
                      <UploadCloud className="size-7 text-muted-foreground" />
                      <span className="text-sm font-medium">
                        {fileItems.length > 0
                          ? `${fileItems.length} image${fileItems.length > 1 ? "s" : ""} selected`
                          : "Click to select images"}
                      </span>
                      <span className="text-xs text-muted-foreground">Drag to reorder below</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => handleFilesSelected(Array.from(e.target.files || []))}
                      />
                    </label>

                    {fileItems.length > 0 && (
                      <SortableImageList
                        items={fileItems}
                        onReorder={setFileItems}
                        onRemove={(fid) => setFileItems((prev) => prev.filter((i) => i.id !== fid))}
                      />
                    )}

                    {uploadProgress && (
                      <p className="text-xs text-primary font-medium animate-pulse">{uploadProgress}</p>
                    )}
                  </TabsContent>

                  {/* --- Cubari / ImageChest --- */}
                  <TabsContent value="imagechest" className="space-y-2 pt-1">
                    <div className="space-y-2">
                      <Label htmlFor="gallery">ImageChest Gallery ID</Label>
                      <Input
                        id="gallery"
                        value={galleryId}
                        onChange={(e) => setGalleryId(e.target.value)}
                        placeholder="e.g. v72wxd6jvr3"
                      />
                      <p className="text-[10px] text-muted-foreground">
                        The ID from the ImageChest URL — Cubari link auto-generated.
                      </p>
                    </div>
                  </TabsContent>
                </Tabs>

                <Button type="submit" className="w-full" disabled={adding}>
                  {adding ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Plus className="mr-2 size-4" />}
                  {adding ? (uploadProgress || "Processing...") : "Add Chapter"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Chapter List */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Current Chapters</CardTitle>
                <CardDescription>{chapters.length} chapter{chapters.length !== 1 ? "s" : ""} — deleting removes B2 files permanently.</CardDescription>
              </div>
              {chapters.some(c => c.source_type === "upload") && (
                <Button variant="outline" size="sm" render={<a href={`/api/series/${id}/chapters/download-bulk?token=${getToken()}`} target="_blank" />}>
                  <Download className="size-4 mr-2" /> Bulk Download
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {chapters.length === 0 ? (
                <div className="flex h-32 flex-col items-center justify-center gap-2 text-muted-foreground">
                  <BookOpen className="size-8 opacity-20" />
                  <p>No chapters yet.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {chapters.sort((a, b) => b.chapter_number - a.chapter_number).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex items-center gap-3">
                        {c.source_type === "upload" && c.pages?.length > 0 && (
                          <div className="relative size-10 shrink-0 overflow-hidden rounded border bg-muted">
                            <Image src={c.pages[0]} alt="Cover" fill className="object-cover" sizes="40px" />
                          </div>
                        )}
                        <div className="flex flex-col">
                          <span className="font-medium">Chapter {c.chapter_number}</span>
                          {c.title && <span className="text-xs text-muted-foreground">{c.title}</span>}
                          <Badge variant="secondary" className="mt-1 w-fit text-[9px] px-1 py-0">
                            {c.source_type === "upload"
                              ? `${c.pages?.length || 0} pages (B2)`
                              : "Cubari"}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {c.source_type === "upload" && (
                          <Button variant="ghost" size="icon" title="Download chapter" render={<a href={`/api/chapters/${c.id}/download?token=${getToken()}`} target="_blank" />}>
                            <Download className="size-4" />
                          </Button>
                        )}
                        {c.source_type === "upload" && (
                          <Button variant="ghost" size="icon" title="Edit chapter" render={<Link href={`/admin/series/${id}/chapters/${c.id}/edit`} />}>
                            <Edit2 className="size-4" />
                          </Button>
                        )}
                        {c.cubari_url && (
                          <Button variant="ghost" size="icon" title="View on Cubari" render={<a href={c.cubari_url} target="_blank" rel="noreferrer" />}>
                            <ExternalLink className="size-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:bg-destructive/10"
                          onClick={() => deleteChapter(c.id)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={showLinkModal} onOpenChange={setShowLinkModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-500">
              <BookOpen className="size-5" /> Chapter Uploaded!
            </DialogTitle>
            <DialogDescription>
              Copy the direct reader link for this chapter:
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex items-center gap-2 mt-2">
            <Input
              readOnly
              value={uploadedChapterLink || ""}
              className="font-mono text-xs select-all bg-muted/50 flex-1"
            />
            <Button
              size="sm"
              onClick={() => {
                if (uploadedChapterLink) {
                  navigator.clipboard.writeText(uploadedChapterLink)
                  toast.success("Link copied to clipboard!")
                }
              }}
              className="shrink-0"
            >
              Copy Link
            </Button>
          </div>

          <DialogFooter className="mt-4 flex sm:justify-between w-full">
            {uploadedChapterLink && (
              <a
                href={uploadedChapterLink}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors",
                  "bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2"
                )}
              >
                Open Chapter <ExternalLink className="size-4 ml-1.5" />
              </a>
            )}
            <Button variant="outline" onClick={() => setShowLinkModal(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
