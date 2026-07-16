"use client"

import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useCallback } from "react"
import {
  ChevronLeft, ChevronRight, ExternalLink, List,
  Settings2, X, BookOpen, AlignJustify, LayoutGrid,
} from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import type { Banner, Chapter } from "@/lib/types"
import { api } from "@/lib/api-client"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useAuth } from "@/components/auth-provider"


// ─── Reader Settings ──────────────────────────────────────────────────────────

type FitMode = "width" | "height" | "both" | "none"
type Layout  = "long-strip" | "single" | "double"
type ReadingDirection = "ltr" | "rtl"

interface ReaderSettings {
  fit: FitMode
  layout: Layout
  pageGap: number          // 0–20 px, only for long-strip
  hideHeader: boolean
  direction: ReadingDirection
}

const DEFAULTS: ReaderSettings = {
  fit: "width",
  layout: "long-strip",
  pageGap: 0,
  hideHeader: true,
  direction: "ltr",
}

const STORAGE_KEY = "reader_settings"

function loadSettings(): ReaderSettings {
  if (typeof window === "undefined") return DEFAULTS
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") }
  } catch {
    return DEFAULTS
  }
}

function saveSettings(s: ReaderSettings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  slug: string
  seriesId: string
  seriesTitle: string
  chapter: Chapter
  prev: number | null
  next: number | null
}

// ─── Image style helpers ──────────────────────────────────────────────────────

function getImgStyle(fit: FitMode): React.CSSProperties {
  switch (fit) {
    case "width":  return { width: "100%", height: "auto", maxWidth: "100%", display: "block" }
    case "height": return { width: "auto", height: "100vh", maxWidth: "none", display: "block" }
    case "both":   return { maxWidth: "100%", maxHeight: "100vh", width: "auto", height: "auto", display: "block" }
    case "none":   return { maxWidth: "none", width: "auto", height: "auto", display: "block" }
  }
}

function getInnerImgStyle(fit: FitMode): React.CSSProperties {
  switch (fit) {
    case "width":  return { width: "100%", height: "auto", display: "block" }
    case "height": return { width: "auto", height: "100%", display: "block" }
    case "both":   return { width: "auto", height: "auto", maxWidth: "100%", maxHeight: "100%", display: "block" }
    case "none":   return { width: "auto", height: "auto", display: "block" }
  }
}

// ─── Settings Panel ───────────────────────────────────────────────────────────

function SettingsPanel({
  settings,
  onChange,
  onClose,
}: {
  settings: ReaderSettings
  onChange: (s: ReaderSettings) => void
  onClose: () => void
}) {
  const set = (patch: Partial<ReaderSettings>) => {
    const next = { ...settings, ...patch }
    onChange(next)
    saveSettings(next)
  }

  const FIT_OPTIONS: { value: FitMode; label: string }[] = [
    { value: "width",  label: "Fit Width" },
    { value: "height", label: "Fit Height" },
    { value: "both",   label: "Fit Both" },
    { value: "none",   label: "No Limit" },
  ]
  const LAYOUT_OPTIONS: { value: Layout; label: string; icon: React.ReactNode }[] = [
    { value: "long-strip", label: "Long Strip", icon: <AlignJustify className="size-4" /> },
    { value: "single",     label: "Single Page", icon: <BookOpen className="size-4" /> },
    { value: "double",     label: "Double Page", icon: <LayoutGrid className="size-4" /> },
  ]

  return (
    <motion.aside
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className="fixed top-0 right-0 z-[60] flex h-full w-72 flex-col gap-5 border-l border-border bg-background/95 p-5 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between">
        <span className="font-semibold text-sm">Reader Settings</span>
        <button onClick={onClose} className="rounded p-1 hover:bg-muted">
          <X className="size-4" />
        </button>
      </div>

      {/* Header visibility */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Header</p>
        <div
          onClick={() => set({ hideHeader: !settings.hideHeader })}
          className="flex cursor-pointer items-center justify-between rounded-lg border border-border p-3 hover:bg-muted/50"
        >
          <span className="text-sm">Auto-hide on scroll</span>
          <div
            className={cn(
              "relative h-5 w-9 rounded-full transition-colors",
              settings.hideHeader ? "bg-primary" : "bg-muted"
            )}
          >
            <div className={cn(
              "absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform",
              settings.hideHeader && "translate-x-4"
            )} />
          </div>
        </div>
      </div>

      {/* Layout */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Layout</p>
        <div className="grid grid-cols-3 gap-1.5">
          {LAYOUT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => set({ layout: opt.value })}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-lg border p-2.5 text-xs transition-colors",
                settings.layout === opt.value
                  ? "border-primary bg-primary/10 text-primary font-medium"
                  : "border-border hover:bg-muted text-muted-foreground"
              )}
            >
              {opt.icon}
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Reading Direction */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Reading Direction</p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => set({ direction: "ltr" })}
            className={cn(
              "rounded-lg border px-3 py-2.5 text-xs transition-colors",
              settings.direction === "ltr"
                ? "border-primary bg-primary/10 text-primary font-medium"
                : "border-border hover:bg-muted text-muted-foreground"
            )}
          >
            Left to Right (LTR)
          </button>
          <button
            onClick={() => set({ direction: "rtl" })}
            className={cn(
              "rounded-lg border px-3 py-2.5 text-xs transition-colors",
              settings.direction === "rtl"
                ? "border-primary bg-primary/10 text-primary font-medium"
                : "border-border hover:bg-muted text-muted-foreground"
            )}
          >
            Right to Left (RTL)
          </button>
        </div>
      </div>

      {/* Fit mode */}
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Image Fit</p>
        <div className="grid grid-cols-2 gap-1.5">
          {FIT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => set({ fit: opt.value })}
              className={cn(
                "rounded-lg border px-3 py-2 text-xs transition-colors",
                settings.fit === opt.value
                  ? "border-primary bg-primary/10 text-primary font-medium"
                  : "border-border hover:bg-muted text-muted-foreground"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Page gap — only for long strip */}
      {settings.layout === "long-strip" && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Page Spacing — <span className="text-foreground">{settings.pageGap}px</span>
          </p>
          <input
            type="range"
            min={0}
            max={20}
            value={settings.pageGap}
            onChange={(e) => set({ pageGap: Number(e.target.value) })}
            className="w-full accent-primary"
          />
          <div className="flex justify-between text-[10px] text-muted-foreground">
            <span>0px</span><span>20px</span>
          </div>
        </div>
      )}
    </motion.aside>
  )
}

function LazyImage({
  src,
  alt,
  fit,
  fallbackHeight = "80vh"
}: {
  src: string
  alt: string
  fit: FitMode
  fallbackHeight?: string
}) {
  const [inView, setInView] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const imgRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      setInView(true)
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true)
          observer.disconnect()
        }
      },
      {
        rootMargin: "800px 0px",
        threshold: 0.01
      }
    )

    if (imgRef.current) {
      observer.observe(imgRef.current)
    }

    return () => observer.disconnect()
  }, [])

  const containerStyle = getImgStyle(fit)
  const imgStyle = getInnerImgStyle(fit)

  return (
    <div
      ref={imgRef}
      className={cn(
        "flex items-center justify-center bg-muted/10 transition-all duration-300 relative",
        !loaded && "opacity-40 animate-pulse"
      )}
      style={{
        ...containerStyle,
        minHeight: !loaded ? fallbackHeight : undefined
      }}
    >
      {inView ? (
        <img
          src={src}
          alt={alt}
          style={imgStyle}
          draggable={false}
          className={cn("transition-opacity duration-300", loaded ? "opacity-100" : "opacity-0")}
          onLoad={() => setLoaded(true)}
        />
      ) : (
        <div className="text-xs text-muted-foreground select-none pointer-events-none py-12">
          Loading page...
        </div>
      )}
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function ChapterReader({ slug, seriesId, seriesTitle, chapter, prev, next }: Props) {
  const router = useRouter()
  const { user } = useAuth()
  const [settings, setSettings] = useState<ReaderSettings>(DEFAULTS)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [headerVisible, setHeaderVisible] = useState(true)
  const [iframeFailed, setIframeFailed] = useState(false)
  const [currentPage, setCurrentPage] = useState(0)      // for single/double layout

  // Mark chapter as read locally and sync to database
  useEffect(() => {
    if (typeof window === "undefined" || !chapter.id) return
    try {
      const local: string[] = JSON.parse(localStorage.getItem("sacachispa_read_chapters") || "[]")
      if (!local.includes(chapter.id)) {
        local.push(chapter.id)
        localStorage.setItem("sacachispa_read_chapters", JSON.stringify(local))
      }

      if (user) {
        api.markChapterAsRead(chapter.id).catch((err) => {
          console.error("[reader] Failed to sync chapter read status to DB:", err)
        })
      }
    } catch (e) {
      console.error(e)
    }
  }, [chapter.id, user])

  const [banners, setBanners] = useState<Banner[]>([])
  const lastScrollY = useRef(0)

  const isUpload = chapter.source_type === "upload" && chapter.pages?.length > 0
  const readerUrl = chapter.cubari_url || `https://cubari.moe/read/imgchest/${chapter.imagechest_gallery_id}/`

  const startBanners = banners.filter((b) => b.position === "start")
  const endBanners   = banners.filter((b) => b.position === "end")

  // For single page, only show banners on the first and last virtual pages
  const allItems: Array<{ type: "page"; url: string } | { type: "banner"; banner: Banner }> = [
    ...startBanners.map((b) => ({ type: "banner" as const, banner: b })),
    ...chapter.pages.map((url) => ({ type: "page" as const, url })),
    ...endBanners.map((b) => ({ type: "banner" as const, banner: b })),
  ]

  const handleNext = useCallback(() => {
    if (settings.layout === "single") {
      if (currentPage < allItems.length - 1) {
        setCurrentPage((p) => p + 1)
      } else if (next !== null) {
        router.push(`/series/${slug}/chapter/${next}`)
      }
    } else if (settings.layout === "double") {
      if (currentPage + 1 < chapter.pages.length) {
        setCurrentPage((p) => Math.min(chapter.pages.length - 1, p + 2))
      } else if (next !== null) {
        router.push(`/series/${slug}/chapter/${next}`)
      }
    }
  }, [settings.layout, currentPage, allItems.length, chapter.pages.length, next, router, slug])

  const handlePrev = useCallback(() => {
    if (settings.layout === "single") {
      if (currentPage > 0) {
        setCurrentPage((p) => p - 1)
      } else if (prev !== null) {
        router.push(`/series/${slug}/chapter/${prev}`)
      }
    } else if (settings.layout === "double") {
      if (currentPage > 0) {
        setCurrentPage((p) => Math.max(0, p - 2))
      } else if (prev !== null) {
        router.push(`/series/${slug}/chapter/${prev}`)
      }
    }
  }, [settings.layout, currentPage, prev, router, slug])

  // Load settings from localStorage after mount
  useEffect(() => { setSettings(loadSettings()) }, [])

  // Load banners once — series-specific banners come before global ones
  useEffect(() => {
    api.listBanners(seriesId)
      .then(({ banners }) => {
        const active = banners.filter((b) => b.is_active)
        // Sort: series-specific banners first, then global
        active.sort((a, b) => {
          if (a.series_id && !b.series_id) return -1
          if (!a.series_id && b.series_id) return 1
          return 0
        })
        setBanners(active)
      })
      .catch(() => {})
  }, [seriesId])

  // Auto-hide header on scroll down
  useEffect(() => {
    if (!settings.hideHeader) { setHeaderVisible(true); return }
    function onScroll() {
      const y = window.scrollY
      setHeaderVisible(y < lastScrollY.current || y < 80)
      lastScrollY.current = y
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [settings.hideHeader])

  // Keyboard navigation
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft"  && prev !== null) router.push(`/series/${slug}/chapter/${prev}`)
      if (e.key === "ArrowRight" && next !== null) router.push(`/series/${slug}/chapter/${next}`)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [prev, next, router, slug])

  // Iframe error detection
  useEffect(() => {
    if (isUpload) return
    setIframeFailed(false)
  }, [readerUrl, isUpload])

  // Reset page on chapter change
  useEffect(() => { setCurrentPage(0) }, [chapter.id])

  // Notify parent header to hide/show
  useEffect(() => {
    const header = document.querySelector("header")
    if (!header) return
    if (!settings.hideHeader) {
      header.style.transform = ""
      header.style.transition = ""
      return
    }
    header.style.transition = "transform 0.25s ease"
    header.style.transform = headerVisible ? "" : "translateY(-100%)"
  }, [headerVisible, settings.hideHeader])

  // ─── Banner helper ────────────────────────────────────────────────────────

  const imgStyle = getImgStyle(settings.fit)

  function BannerImg({ banner }: { banner: Banner }) {
    const img = (
      <img
        src={banner.image_url}
        alt="Banner"
        style={{ width: "100%", height: "auto", maxWidth: "100%", display: "block" }}
        draggable={false}
      />
    )
    return banner.link_url ? (
      <a href={banner.link_url} target="_blank" rel="noopener noreferrer" className="block w-full">
        {img}
      </a>
    ) : <div className="w-full">{img}</div>
  }


  function renderLongStrip() {
    return (
      <div className="w-[100%] mx-auto overflow-x-auto">
        <div className="flex flex-col items-center mx-auto w-fit min-w-full" style={{ gap: settings.pageGap }}>
          {startBanners.map((b) => <BannerImg key={`sb-${b.id}`} banner={b} />)}
          {chapter.pages.map((url, i) => (
            <LazyImage
              key={i}
              src={url}
              alt={`Page ${i + 1}`}
              fit={settings.fit}
              fallbackHeight="80vh"
            />
          ))}
          {endBanners.map((b) => <BannerImg key={`eb-${b.id}`} banner={b} />)}
        </div>
      </div>
    )
  }

  function renderSinglePage() {
    const isRTL = settings.direction === "rtl"
    const item = allItems[currentPage]

    return (
      <div className="flex flex-col items-center gap-3 w-full font-sans">
        <div className="w-full overflow-x-auto">
          <div className="mx-auto w-fit flex justify-center min-w-full">
            {item?.type === "banner" ? (
              <BannerImg banner={item.banner} />
            ) : item?.type === "page" ? (
              <div className="relative group/reader select-none overflow-hidden rounded-lg border border-border/50">
                {/* Left overlay click area */}
                <div
                  onClick={isRTL ? handleNext : handlePrev}
                  className="absolute top-0 left-0 w-1/2 h-full z-10 cursor-pointer flex items-center justify-start pl-4 group/left"
                  title={isRTL ? "Next page" : "Previous page"}
                >
                  <div className="opacity-0 group-hover/left:opacity-100 transition-opacity duration-200 bg-black/40 hover:bg-black/60 text-white rounded-full p-2.5 backdrop-blur-xs select-none">
                    <ChevronLeft className="size-6" />
                  </div>
                </div>

                {/* Right overlay click area */}
                <div
                  onClick={isRTL ? handlePrev : handleNext}
                  className="absolute top-0 right-0 w-1/2 h-full z-10 cursor-pointer flex items-center justify-end pr-4 group/right"
                  title={isRTL ? "Previous page" : "Next page"}
                >
                  <div className="opacity-0 group-hover/right:opacity-100 transition-opacity duration-200 bg-black/40 hover:bg-black/60 text-white rounded-full p-2.5 backdrop-blur-xs select-none">
                    <ChevronRight className="size-6" />
                  </div>
                </div>

                <img src={item.url} alt={`Page ${currentPage + 1}`} style={imgStyle} draggable={false} />
              </div>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm text-muted-foreground select-none">
          <button
            disabled={isRTL ? currentPage >= allItems.length - 1 : currentPage === 0}
            onClick={isRTL ? handleNext : handlePrev}
            className="rounded p-1 hover:bg-muted disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="size-5" />
          </button>
          <span>{currentPage + 1} / {allItems.length}</span>
          <button
            disabled={isRTL ? currentPage === 0 : currentPage >= allItems.length - 1}
            onClick={isRTL ? handlePrev : handleNext}
            className="rounded p-1 hover:bg-muted disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
    )
  }

  function renderDoublePage() {
    const isRTL = settings.direction === "rtl"
    const firstIdx = currentPage
    const secondIdx = currentPage + 1

    const firstUrl = chapter.pages[firstIdx]
    const secondUrl = secondIdx < chapter.pages.length ? chapter.pages[secondIdx] : null

    // In RTL, page N (firstIdx) is on the right, second is on the left
    const leftUrl = isRTL ? secondUrl : firstUrl
    const rightUrl = isRTL ? firstUrl : secondUrl

    const leftPageLabel = isRTL ? secondIdx + 1 : firstIdx + 1
    const rightPageLabel = isRTL ? firstIdx + 1 : secondIdx + 1

    return (
      <div className="flex flex-col items-center gap-3 w-full font-sans">
        <div className="w-full overflow-x-auto">
          <div className="mx-auto w-fit flex justify-center min-w-full">
            <div className="relative group/reader flex items-start gap-0.5 select-none overflow-hidden rounded-lg border border-border/50">
              {/* Left overlay click area */}
              <div
                onClick={isRTL ? handleNext : handlePrev}
                className="absolute top-0 left-0 w-1/2 h-full z-10 cursor-pointer flex items-center justify-start pl-4 group/left"
                title={isRTL ? "Next page" : "Previous page"}
              >
                <div className="opacity-0 group-hover/left:opacity-100 transition-opacity duration-200 bg-black/40 hover:bg-black/60 text-white rounded-full p-2.5 backdrop-blur-xs select-none">
                  <ChevronLeft className="size-6" />
                </div>
              </div>

              {/* Right overlay click area */}
              <div
                onClick={isRTL ? handlePrev : handleNext}
                className="absolute top-0 right-0 w-1/2 h-full z-10 cursor-pointer flex items-center justify-end pr-4 group/right"
                title={isRTL ? "Previous page" : "Next page"}
              >
                <div className="opacity-0 group-hover/right:opacity-100 transition-opacity duration-200 bg-black/40 hover:bg-black/60 text-white rounded-full p-2.5 backdrop-blur-xs select-none">
                  <ChevronRight className="size-6" />
                </div>
              </div>

              {leftUrl && (
                <img
                  src={leftUrl}
                  alt={`Page ${leftPageLabel}`}
                  style={{ ...imgStyle, width: settings.fit === "none" ? "auto" : "50%" }}
                  draggable={false}
                />
              )}
              {rightUrl && (
                <img
                  src={rightUrl}
                  alt={`Page ${rightPageLabel}`}
                  style={{ ...imgStyle, width: settings.fit === "none" ? "auto" : "50%" }}
                  draggable={false}
                />
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 text-sm text-muted-foreground select-none">
          <button
            disabled={isRTL ? currentPage + 1 >= chapter.pages.length : currentPage === 0}
            onClick={isRTL ? handleNext : handlePrev}
            className="rounded p-1 hover:bg-muted disabled:opacity-30 transition-colors"
          >
            <ChevronLeft className="size-5" />
          </button>
          <span>{firstIdx + 1}{secondUrl ? `–${secondIdx + 1}` : ""} / {chapter.pages.length}</span>
          <button
            disabled={isRTL ? currentPage === 0 : currentPage + 1 >= chapter.pages.length}
            onClick={isRTL ? handlePrev : handleNext}
            className="rounded p-1 hover:bg-muted disabled:opacity-30 transition-colors"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>
    )
  }

  // ─── Nav Bar ──────────────────────────────────────────────────────────────

  const NavBar = (
    <div className="flex items-center justify-between gap-2">
      <Button
        variant="secondary" size="sm" className="gap-1"
        disabled={prev === null}
        onClick={() => prev !== null && router.push(`/series/${slug}/chapter/${prev}`)}
      >
        <ChevronLeft className="size-4" /> Prev
      </Button>

      <div className="flex items-center gap-1">
        <Button render={<Link href={`/series/${slug}`} />} variant="ghost" size="sm" className="gap-1">
          <List className="size-4" /> Chapters
        </Button>
        {/* SETTINGS */}
        {isUpload && process.env.NEXT_PUBLIC_DISABLE_READER_SETTINGS !== "true" && (
          <Button
            variant="ghost" size="icon"
            onClick={() => setSettingsOpen((o) => !o)}
            aria-label="Reader settings"
            className={settingsOpen ? "bg-muted" : ""}
          >
            <Settings2 className="size-4" />
          </Button>
        )}
      </div>

      <Button
        variant="secondary" size="sm" className="gap-1"
        disabled={next === null}
        onClick={() => next !== null && router.push(`/series/${slug}/chapter/${next}`)}
      >
        Next <ChevronRight className="size-4" />
      </Button>
    </div>
  )

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <>
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-6">
        <div className="space-y-1">
          <Link href={`/series/${slug}`} className="text-sm text-muted-foreground hover:text-foreground">
            {seriesTitle}
          </Link>
          <h1 className="font-heading text-xl font-bold">
            Chapter {chapter.chapter_number}
            {chapter.title ? `: ${chapter.title}` : ""}
          </h1>
        </div>

        {NavBar}

        {isUpload ? (
          settings.layout === "long-strip"
            ? renderLongStrip()
            : settings.layout === "single"
              ? renderSinglePage()
              : renderDoublePage()
        ) : (
          <>
            <div
              className="relative w-full overflow-hidden rounded-lg border border-border bg-black"
              style={{ height: "calc(100vh - 220px)", minHeight: 480 }}
            >
              <iframe
                src={readerUrl}
                title={`${seriesTitle} Chapter ${chapter.chapter_number}`}
                className="size-full"
                allow="fullscreen"
                loading="lazy"
                onError={() => setIframeFailed(true)}
              />
            </div>
            <div className="rounded-lg border border-border bg-card/40 p-4 text-center text-sm text-muted-foreground">
              Trouble loading?{" "}
              <a href={readerUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                Open on Cubari <ExternalLink className="size-3.5" />
              </a>
              {iframeFailed && <span className="ml-1">The embedded reader may be blocked — use the link above.</span>}
            </div>
          </>
        )}

        {NavBar}
      </div>

      {/* Settings sidebar */}
      <AnimatePresence>
        {settingsOpen && process.env.NEXT_PUBLIC_DISABLE_READER_SETTINGS !== "true" && (
          <SettingsPanel
            settings={settings}
            onChange={setSettings}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
