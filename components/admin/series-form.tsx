"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { api } from "@/lib/api-client"
import type { Series } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { toast } from "sonner"
import { Loader2, UploadCloud, Plus, X, Download } from "lucide-react"

interface SeriesFormProps {
  initialData?: Series
}

const LANG_LABELS: Record<string, string> = {
  en: "English",
  es: "Spanish",
  ja: "Japanese",
}

export function SeriesForm({ initialData }: SeriesFormProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    title: initialData?.title ?? "",
    slug: initialData?.slug ?? "",
    description: initialData?.description ?? "",
    cover_image_url: initialData?.cover_image_url ?? "",
    author: initialData?.author ?? "",
    artist: initialData?.artist ?? "",
    status: initialData?.status ?? "ongoing",
    type: initialData?.type ?? "manga",
    is_featured: initialData?.is_featured ?? false,
    is_popular: initialData?.is_popular ?? false,
    genres: initialData?.genres?.join(", ") ?? "",
    rating: initialData?.rating ?? 0,
    banner_image_url: initialData?.banner_image_url ?? "",
  })

  const [altNames, setAltNames] = useState<{ es: string[]; ja: string[]; en: string[] }>({
    es: initialData?.alt_names?.es ?? [],
    ja: initialData?.alt_names?.ja ?? [],
    en: initialData?.alt_names?.en ?? [],
  })

  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [bannerFile, setBannerFile] = useState<File | null>(null)

  // MangaDex import state
  const [importInput, setImportInput] = useState("")
  const [importing, setImporting] = useState(false)
  const [showImport, setShowImport] = useState(false)

  const [coverMode, setCoverMode] = useState<"url" | "upload">(initialData?.cover_image_url && !initialData.cover_image_url.includes("backblaze") ? "url" : "upload")
  const [bannerMode, setBannerMode] = useState<"url" | "upload">(initialData?.banner_image_url && !initialData.banner_image_url.includes("backblaze") ? "url" : "upload")

  function addAltName(lang: "es" | "ja" | "en") {
    setAltNames(prev => ({ ...prev, [lang]: [...prev[lang], ""] }))
  }

  function removeAltName(lang: "es" | "ja" | "en", index: number) {
    setAltNames(prev => ({
      ...prev,
      [lang]: prev[lang].filter((_, i) => i !== index),
    }))
  }

  function updateAltName(lang: "es" | "ja" | "en", index: number, value: string) {
    setAltNames(prev => ({
      ...prev,
      [lang]: prev[lang].map((v, i) => (i === index ? value : v)),
    }))
  }

  async function uploadFile(file: File, folder: string): Promise<string> {
    const formData = new FormData()
    formData.append("file", file)
    formData.append("folder", folder)
    const { publicUrl } = await api.uploadFileContent(formData)
    return publicUrl
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      let finalCover = formData.cover_image_url
      let finalBanner = formData.banner_image_url

      if (coverMode === "upload" && coverFile) {
        finalCover = await uploadFile(coverFile, "covers")
      }
      if (bannerMode === "upload" && bannerFile) {
        finalBanner = await uploadFile(bannerFile, "banners")
      }

      // Clean alt_names: remove empty strings
      const cleanAltNames = {
        es: altNames.es.filter(n => n.trim()),
        ja: altNames.ja.filter(n => n.trim()),
        en: altNames.en.filter(n => n.trim()),
      }

      const payload = {
        ...formData,
        cover_image_url: finalCover,
        banner_image_url: finalBanner,
        genres: formData.genres.split(",").map((g) => g.trim()).filter(Boolean),
        rating: Number(formData.rating),
        alt_names: cleanAltNames,
      }

      if (initialData) {
        await api.updateSeries(initialData.id, payload)
        toast.success("Series updated")
      } else {
        await api.createSeries(payload)
        toast.success("Series created")
      }
      router.push("/admin/series")
      router.refresh()
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Something went wrong")
    } finally {
      setLoading(false)
    }
  }

  async function handleMangaDexImport() {
    const input = importInput.trim()
    if (!input) { toast.error("Enter a MangaDex URL or manga ID"); return }
    setImporting(true)
    try {
      const data = await api.importFromMangaDex(input)
      setFormData({
        title: data.title || "",
        slug: "",
        description: data.description || "",
        cover_image_url: data.cover_image_url || "",
        author: data.author || "",
        artist: data.artist || "",
        status: data.status || "ongoing",
        type: data.type || "manga",
        is_featured: false,
        is_popular: false,
        genres: (data.genres || []).join(", "),
        rating: 0,
        banner_image_url: "",
      })
      setAltNames({
        en: data.alt_names?.en || [],
        es: data.alt_names?.es || [],
        ja: data.alt_names?.ja || [],
      })
      setCoverMode("url")
      toast.success(`Imported "${data.title}" from MangaDex`)
      setShowImport(false)
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to import from MangaDex")
    } finally {
      setImporting(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-8">
      {/* MangaDex Import — only for new series */}
      {!initialData && (
        <div className="border border-dashed border-orange-500/30 bg-orange-500/5 rounded-xl p-4 space-y-3">
          <button
            type="button"
            onClick={() => setShowImport(!showImport)}
            className="flex items-center gap-2 text-sm font-bold text-orange-400 hover:text-orange-300 cursor-pointer transition-colors"
          >
            <Download className="size-4" />
            Import from MangaDex
          </button>
          {showImport && (
            <div className="flex gap-2">
              <Input
                value={importInput}
                onChange={(e) => setImportInput(e.target.value)}
                placeholder="MangaDex URL or manga UUID..."
                className="flex-1"
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleMangaDexImport() } }}
              />
              <Button type="button" onClick={handleMangaDexImport} disabled={importing} className="shrink-0">
                {importing && <Loader2 className="mr-2 size-4 animate-spin" />}
                Import
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input
            id="title"
            required
            value={formData.title}
            onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="e.g. Solo Ascension"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="slug">Slug (Optional)</Label>
          <Input
            id="slug"
            value={formData.slug}
            onChange={(e) => setFormData((prev) => ({ ...prev, slug: e.target.value }))}
            placeholder="e.g. solo-ascension"
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            rows={4}
            value={formData.description}
            onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Enter series description..."
          />
        </div>
        <div className="space-y-3">
          <Label>Cover Image</Label>
          <Tabs value={coverMode} onValueChange={(v) => setCoverMode(v as any)} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-2">
              <TabsTrigger value="upload">Upload File</TabsTrigger>
              <TabsTrigger value="url">External URL</TabsTrigger>
            </TabsList>
            <TabsContent value="upload">
              <div className="flex items-center gap-4">
                <Button variant="outline" className="w-full relative overflow-hidden" type="button">
                  <input
                    type="file"
                    accept="image/*"
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  />
                  <UploadCloud className="mr-2 size-4" />
                  {coverFile ? coverFile.name : formData.cover_image_url && initialData ? "Change Uploaded Image" : "Select Image File..."}
                </Button>
              </div>
            </TabsContent>
            <TabsContent value="url">
              <Input
                type="url"
                value={formData.cover_image_url}
                onChange={(e) => setFormData((prev) => ({ ...prev, cover_image_url: e.target.value }))}
                placeholder="https://..."
              />
            </TabsContent>
          </Tabs>
        </div>
        <div className="space-y-3">
          <Label>Banner Image (Optional)</Label>
          <Tabs value={bannerMode} onValueChange={(v) => setBannerMode(v as any)} className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-2">
              <TabsTrigger value="upload">Upload File</TabsTrigger>
              <TabsTrigger value="url">External URL</TabsTrigger>
            </TabsList>
            <TabsContent value="upload">
              <div className="flex items-center gap-4">
                <Button variant="outline" className="w-full relative overflow-hidden" type="button">
                  <input
                    type="file"
                    accept="image/*"
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    onChange={(e) => setBannerFile(e.target.files?.[0] || null)}
                  />
                  <UploadCloud className="mr-2 size-4" />
                  {bannerFile ? bannerFile.name : formData.banner_image_url && initialData ? "Change Uploaded Banner" : "Select Banner File..."}
                </Button>
              </div>
            </TabsContent>
            <TabsContent value="url">
              <Input
                type="url"
                value={formData.banner_image_url}
                onChange={(e) => setFormData((prev) => ({ ...prev, banner_image_url: e.target.value }))}
                placeholder="https://..."
              />
            </TabsContent>
          </Tabs>
        </div>
        <div className="space-y-2">
          <Label htmlFor="genres">Genres (comma separated)</Label>
          <Input
            id="genres"
            value={formData.genres}
            onChange={(e) => setFormData((prev) => ({ ...prev, genres: e.target.value }))}
            placeholder="Action, Fantasy, Adventure"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="author">Author</Label>
          <Input
            id="author"
            value={formData.author}
            onChange={(e) => setFormData((prev) => ({ ...prev, author: e.target.value }))}
            placeholder="e.g. Han Jae"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="artist">Artist</Label>
          <Input
            id="artist"
            value={formData.artist}
            onChange={(e) => setFormData((prev) => ({ ...prev, artist: e.target.value }))}
            placeholder="e.g. Studio Reve"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="type">Type</Label>
          <Select
            value={formData.type}
            onValueChange={(val) => setFormData((prev) => ({ ...prev, type: val as any }))}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="manga">Manga</SelectItem>
              <SelectItem value="manhwa">Manhwa</SelectItem>
              <SelectItem value="manhua">Manhua</SelectItem>
              <SelectItem value="webtoon">Webtoon</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select
            value={formData.status}
            onValueChange={(val) => setFormData((prev) => ({ ...prev, status: val as any }))}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ongoing">Ongoing</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="hiatus">Hiatus</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
           <Label htmlFor="rating">Rating (0-10)</Label>
           <Input 
             id="rating"
             type="number"
             step="0.1"
             min="0"
             max="10"
             value={formData.rating}
             onChange={(e) => setFormData((prev) => ({ ...prev, rating: Number(e.target.value) }))}
           />
        </div>
        <div className="flex items-center space-x-6 pt-8">
           <div className="flex items-center space-x-2">
             <Switch 
               id="featured" 
               checked={formData.is_featured} 
               onCheckedChange={(val) => setFormData(prev => ({ ...prev, is_featured: val }))}
             />
             <Label htmlFor="featured">Featured</Label>
           </div>
           <div className="flex items-center space-x-2">
             <Switch 
               id="popular" 
               checked={formData.is_popular} 
               onCheckedChange={(val) => setFormData(prev => ({ ...prev, is_popular: val }))}
             />
             <Label htmlFor="popular">Popular</Label>
           </div>
        </div>
      </div>

      {/* Alternative Names Section */}
      <div className="space-y-4 border-t border-border pt-6">
        <div>
          <Label className="text-base font-semibold">Alternative Names (Optional)</Label>
          <p className="text-xs text-muted-foreground mt-1">Add alternative titles in different languages. You can add as many as needed.</p>
        </div>

        {(["en", "es", "ja"] as const).map((lang) => (
          <div key={lang} className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase bg-muted/50 border border-border/50 px-1.5 py-0.5 rounded text-muted-foreground">{lang}</span>
                {LANG_LABELS[lang]}
              </Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1 text-xs h-7 cursor-pointer"
                onClick={() => addAltName(lang)}
              >
                <Plus className="size-3" />
                Add
              </Button>
            </div>
            {altNames[lang].length === 0 && (
              <p className="text-xs text-muted-foreground/60 italic pl-1">No alternative names added.</p>
            )}
            {altNames[lang].map((name, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  value={name}
                  onChange={(e) => updateAltName(lang, i, e.target.value)}
                  placeholder={`Alternative title in ${LANG_LABELS[lang]}...`}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0 size-8 text-muted-foreground hover:text-red-400 cursor-pointer"
                  onClick={() => removeAltName(lang, i)}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="flex justify-end gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={loading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
          {initialData ? "Update Series" : "Create Series"}
        </Button>
      </div>
    </form>
  )
}
