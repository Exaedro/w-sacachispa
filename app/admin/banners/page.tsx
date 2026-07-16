"use client"

import { useEffect, useRef, useState } from "react"
import { ImagePlus, Trash2, ExternalLink, ToggleLeft, ToggleRight, GripVertical, Upload, Link as LinkIcon, ArrowUpDown, Search, Check, ChevronDown, X, Pencil } from "lucide-react"
import { api } from "@/lib/api-client"
import type { Banner, Series } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

// ─── Image uploader helper ─────────────────────────────────────────────────

function useImageUpload() {
  const [uploading, setUploading] = useState(false)

  async function upload(file: File): Promise<string> {
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("folder", "banners")
      const { publicUrl } = await api.uploadFileContent(fd)
      return publicUrl
    } finally {
      setUploading(false)
    }
  }

  return { upload, uploading }
}

// ─── Add Banner Form ────────────────────────────────────────────────────────

function SeriesSelector({
  value,
  onChange,
  allSeries
}: {
  value: string
  onChange: (id: string) => void
  allSeries: Series[]
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const selectedSeries = allSeries.find(s => s.id === value)

  const filteredSeries = allSeries.filter(s =>
    s.title.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="relative w-full" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring text-left"
      >
        <span className="truncate">
          {selectedSeries ? `📖 ${selectedSeries.title}` : "🌐 Global (all chapters)"}
        </span>
        <ChevronDown className="h-4 w-4 opacity-50 shrink-0" />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 max-h-60 w-full overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md flex flex-col">
          <div className="flex items-center border-b px-3 bg-muted/20">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <input
              type="text"
              placeholder="Search series..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex h-9 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground"
              autoFocus
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="h-4 w-4 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4 shrink-0" />
              </button>
            )}
          </div>
          <div className="overflow-y-auto p-1 space-y-0.5 flex-1 max-h-[160px]">
            <button
              type="button"
              onClick={() => {
                onChange("")
                setOpen(false)
                setSearch("")
              }}
              className={cn(
                "relative flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground text-left",
                !value && "bg-accent text-accent-foreground"
              )}
            >
              <Check className={cn("mr-2 h-4 w-4 shrink-0", !value ? "opacity-100" : "opacity-0")} />
              <span className="truncate">🌐 Global (all chapters)</span>
            </button>
            {filteredSeries.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                No series found.
              </div>
            ) : (
              filteredSeries.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onChange(s.id)
                    setOpen(false)
                    setSearch("")
                  }}
                  className={cn(
                    "relative flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors hover:bg-accent hover:text-accent-foreground text-left",
                    value === s.id && "bg-accent text-accent-foreground"
                  )}
                >
                  <Check className={cn("mr-2 h-4 w-4 shrink-0", value === s.id ? "opacity-100" : "opacity-0")} />
                  <span className="truncate">📖 {s.title}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function AddBannerForm({
  onCreated,
  onUpdated,
  allSeries,
  editingBanner,
  onCancelEdit,
}: {
  onCreated: (b: Banner) => void
  onUpdated: (b: Banner) => void
  allSeries: Series[]
  editingBanner: Banner | null
  onCancelEdit: () => void
}) {
  const { upload, uploading } = useImageUpload()
  const fileRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [imageUrl, setImageUrl] = useState("")
  const [linkUrl, setLinkUrl] = useState("")
  const [position, setPosition] = useState<"start" | "end">("end")
  const [seriesId, setSeriesId] = useState<string>("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (editingBanner) {
      setImageUrl(editingBanner.image_url)
      setPreview(editingBanner.image_url)
      setLinkUrl(editingBanner.link_url || "")
      setPosition(editingBanner.position)
      setSeriesId(editingBanner.series_id || "")
    } else {
      setImageUrl("")
      setPreview(null)
      setLinkUrl("")
      setPosition("end")
      setSeriesId("")
    }
  }, [editingBanner])

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setPreview(URL.createObjectURL(file))
    const url = await upload(file)
    setImageUrl(url)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!imageUrl) { toast.error("Please upload or paste an image URL"); return }
    setSubmitting(true)
    try {
      if (editingBanner) {
        const { banner } = await api.updateBanner(editingBanner.id, {
          image_url: imageUrl,
          link_url: linkUrl || null,
          position,
          series_id: seriesId || null,
        })
        const seriesObj = allSeries.find(s => s.id === seriesId)
        banner.series_title = seriesObj ? seriesObj.title : null
        onUpdated(banner)
        toast.success("Banner updated!")
      } else {
        const { banner } = await api.createBanner({
          image_url: imageUrl,
          link_url: linkUrl || undefined,
          position,
          series_id: seriesId || null,
        })
        onCreated(banner)
        setImageUrl(""); setLinkUrl(""); setPreview(null); setSeriesId("")
        if (fileRef.current) fileRef.current.value = ""
        toast.success("Banner created!")
      }
    } catch {
      toast.error(editingBanner ? "Failed to update banner" : "Failed to create banner")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-6 space-y-5">
      <h2 className="font-semibold text-base flex items-center gap-2">
        {editingBanner ? <Pencil className="size-4 text-primary" /> : <ImagePlus className="size-4" />}
        {editingBanner ? "Edit Banner" : "New Banner"}
      </h2>

      {/* Image upload area */}
      <div
        className="relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/30 hover:bg-muted/50 transition-colors cursor-pointer min-h-[120px] overflow-hidden"
        onClick={() => fileRef.current?.click()}
      >
        {preview ? (
          <img src={preview} alt="Preview" className="w-full max-h-40 object-contain" />
        ) : (
          <div className="flex flex-col items-center gap-2 py-6 text-muted-foreground">
            <Upload className="size-8 opacity-40" />
            <span className="text-sm">Click to upload image</span>
          </div>
        )}
        {uploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60 text-sm">Uploading...</div>
        )}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="banner-img-url" className="text-xs text-muted-foreground">Or paste image URL</Label>
        <Input
          id="banner-img-url"
          placeholder="https://..."
          value={imageUrl}
          onChange={(e) => { setImageUrl(e.target.value); if (!preview) setPreview(e.target.value) }}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="banner-link" className="text-xs text-muted-foreground flex items-center gap-1">
          <LinkIcon className="size-3" /> Link URL (optional)
        </Label>
        <Input
          id="banner-link"
          placeholder="https://discord.gg/..."
          value={linkUrl}
          onChange={(e) => setLinkUrl(e.target.value)}
        />
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Position in chapter</Label>
        <div className="grid grid-cols-2 gap-2">
          {(["start", "end"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPosition(p)}
              className={cn(
                "rounded-lg border py-2.5 text-sm font-medium transition-colors capitalize",
                position === p
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:bg-muted"
              )}
            >
              {p === "start" ? "🔝 Beginning" : "🔚 End"}
            </button>
          ))}
        </div>
      </div>

      {/* Series selector */}
      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">
          Assign to Series (optional — leave empty for global)
        </Label>
        <SeriesSelector value={seriesId} onChange={setSeriesId} allSeries={allSeries} />
      </div>

      <div className="flex gap-2">
        {editingBanner && (
          <Button type="button" variant="outline" className="flex-1" onClick={onCancelEdit}>
            Cancel
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={submitting || uploading}>
          {submitting ? "Saving..." : editingBanner ? "Save Changes" : "Create Banner"}
        </Button>
      </div>
    </form>
  )
}

// ─── Banner Card ────────────────────────────────────────────────────────────

function BannerCard({ banner, onDelete, onToggle, onEdit }: {
  banner: Banner
  onDelete: (id: string) => void
  onToggle: (banner: Banner) => void
  onEdit: (banner: Banner) => void
}) {
  return (
    <div className={cn(
      "relative flex flex-col gap-3 rounded-xl border bg-card p-4 transition-opacity",
      !banner.is_active && "opacity-50"
    )}>
      <div className="relative overflow-hidden rounded-lg border border-border bg-muted/20 max-h-36">
        <img src={banner.image_url} alt="Banner" className="w-full object-contain max-h-36" />
      </div>

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground flex-wrap">
        <span className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium capitalize",
          banner.position === "start" ? "bg-blue-500/10 text-blue-400" : "bg-purple-500/10 text-purple-400"
        )}>
          {banner.position === "start" ? "🔝 Beginning" : "🔚 End"}
        </span>

        {banner.series_title ? (
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium bg-amber-500/10 text-amber-500 truncate max-w-[140px]">
            📖 {banner.series_title}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium bg-green-500/10 text-green-500">
            🌐 Global
          </span>
        )}

        {banner.link_url && (
          <a
            href={banner.link_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 truncate max-w-[140px] text-primary hover:underline"
          >
            <ExternalLink className="size-3 shrink-0" />
            {banner.link_url}
          </a>
        )}
      </div>

      <div className="flex items-center gap-2 mt-auto">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 flex-1"
          onClick={() => onToggle(banner)}
        >
          {banner.is_active
            ? <><ToggleRight className="size-4 text-green-500" /> Active</>
            : <><ToggleLeft className="size-4 text-muted-foreground" /> Inactive</>}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onEdit(banner)}
          className="hover:bg-muted"
        >
          <Pencil className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="text-destructive hover:bg-destructive/10"
          onClick={() => onDelete(banner.id)}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </div>
  )
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default function AdminBannersPage() {
  const [banners, setBanners] = useState<Banner[]>([])
  const [allSeries, setAllSeries] = useState<Series[]>([])
  const [loading, setLoading] = useState(true)
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null)

  useEffect(() => {
    Promise.all([
      api.listBanners(),
      api.listAllSeries(),
    ])
      .then(([bannersRes, seriesRes]) => {
        setBanners(bannersRes.banners)
        setAllSeries(seriesRes.items)
      })
      .finally(() => setLoading(false))
  }, [])

  function handleCreated(b: Banner) {
    setBanners((prev) => [...prev, b])
  }

  function handleUpdated(b: Banner) {
    setBanners((prev) => prev.map((item) => item.id === b.id ? b : item))
    setEditingBanner(null)
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this banner?")) return
    await api.deleteBanner(id)
    setBanners((prev) => prev.filter((b) => b.id !== id))
    if (editingBanner?.id === id) {
      setEditingBanner(null)
    }
    toast.success("Banner deleted")
  }

  async function handleToggle(banner: Banner) {
    const { banner: updated } = await api.updateBanner(banner.id, { is_active: !banner.is_active })
    setBanners((prev) => prev.map((b) => b.id === updated.id ? updated : b))
    if (editingBanner?.id === banner.id) {
      setEditingBanner(updated)
    }
  }

  const startBanners = banners.filter((b) => b.position === "start")
  const endBanners   = banners.filter((b) => b.position === "end")

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Banners</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Banners appear in every uploaded chapter — either at the beginning or the end.
          You can assign banners to a specific series or make them global.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4">
          <AddBannerForm
            onCreated={handleCreated}
            onUpdated={handleUpdated}
            allSeries={allSeries}
            editingBanner={editingBanner}
            onCancelEdit={() => setEditingBanner(null)}
          />
        </div>

        <div className="space-y-6">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading banners...</p>
          ) : banners.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
              No banners yet. Create one to get started.
            </div>
          ) : (
            <>
              {startBanners.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">🔝 Beginning of Chapter</h2>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {startBanners.map((b) => (
                      <BannerCard key={b.id} banner={b} onDelete={handleDelete} onToggle={handleToggle} onEdit={setEditingBanner} />
                    ))}
                  </div>
                </div>
              )}
              {endBanners.length > 0 && (
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">🔚 End of Chapter</h2>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {endBanners.map((b) => (
                      <BannerCard key={b.id} banner={b} onDelete={handleDelete} onToggle={handleToggle} onEdit={setEditingBanner} />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
