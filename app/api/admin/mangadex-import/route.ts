import { NextResponse } from "next/server"
import { requireAdmin, handleError, ApiError } from "@/lib/api-helpers"

// MangaDex status → our status
const STATUS_MAP: Record<string, string> = {
  ongoing: "ongoing",
  completed: "completed",
  hiatus: "hiatus",
  cancelled: "cancelled",
}

// Original language → our type
const TYPE_MAP: Record<string, string> = {
  ja: "manga",
  ko: "manhwa",
  zh: "manhua",
  "zh-hk": "manhua",
}

// Extract UUID from a MangaDex URL or raw UUID
function extractMangaDexId(input: string): string | null {
  // Already a UUID
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  if (uuidRegex.test(input.trim())) return input.trim()

  // URL like https://mangadex.org/title/UUID/...
  const urlMatch = input.match(/mangadex\.org\/title\/([0-9a-f-]{36})/i)
  if (urlMatch) return urlMatch[1]

  return null
}

export async function GET(req: Request) {
  try {
    await requireAdmin(req)

    const url = new URL(req.url)
    const rawId = url.searchParams.get("id")
    if (!rawId) throw new ApiError(400, "Missing 'id' parameter. Provide a MangaDex manga UUID or URL.")

    const mangaId = extractMangaDexId(rawId)
    if (!mangaId) throw new ApiError(400, "Invalid MangaDex ID or URL. Expected a UUID or a mangadex.org/title/... URL.")

    // Fetch from MangaDex API
    const mdUrl = `https://api.mangadex.org/manga/${mangaId}?includes[]=author&includes[]=artist&includes[]=cover_art`
    const mdRes = await fetch(mdUrl, {
      headers: { "User-Agent": "SacachispaAdmin/1.0" },
    })

    if (!mdRes.ok) {
      if (mdRes.status === 404) throw new ApiError(404, "Manga not found on MangaDex.")
      throw new ApiError(502, `MangaDex API returned ${mdRes.status}`)
    }

    const mdData = await mdRes.json()
    const manga = mdData.data
    const attrs = manga.attributes

    // Title: prefer English, then romanized Japanese, then first available
    const title =
      attrs.title?.en ||
      attrs.title?.["ja-ro"] ||
      attrs.title?.ja ||
      Object.values(attrs.title || {})[0] ||
      "Untitled"

    // Description: prefer English
    const description =
      attrs.description?.en ||
      attrs.description?.["es-la"] ||
      attrs.description?.es ||
      Object.values(attrs.description || {})[0] ||
      null

    // Status
    const status = STATUS_MAP[attrs.status] || "ongoing"

    // Type based on original language
    const type = TYPE_MAP[attrs.originalLanguage] || "manga"

    // Author and Artist from relationships
    let author: string | null = null
    let artist: string | null = null
    for (const rel of manga.relationships || []) {
      if (rel.type === "author" && !author) {
        author = rel.attributes?.name || null
      }
      if (rel.type === "artist" && !artist) {
        artist = rel.attributes?.name || null
      }
    }

    // Cover art
    let cover_image_url: string | null = null
    for (const rel of manga.relationships || []) {
      if (rel.type === "cover_art" && rel.attributes?.fileName) {
        cover_image_url = `https://uploads.mangadex.org/covers/${mangaId}/${rel.attributes.fileName}`
        break
      }
    }

    // Genres from tags
    const genres: string[] = []
    for (const tag of attrs.tags || []) {
      const group = tag.attributes?.group
      if (group === "genre" || group === "theme") {
        const name = tag.attributes?.name?.en
        if (name) genres.push(name)
      }
    }

    // Alt names grouped by language (en, es, ja)
    const alt_names: { en: string[]; es: string[]; ja: string[] } = { en: [], es: [], ja: [] }
    for (const altTitle of attrs.altTitles || []) {
      for (const [lang, name] of Object.entries(altTitle) as [string, string][]) {
        if (lang === "en" && name) alt_names.en.push(name)
        else if ((lang === "es" || lang === "es-la") && name) alt_names.es.push(name)
        else if ((lang === "ja" || lang === "ja-ro") && name) alt_names.ja.push(name)
      }
    }

    // Return parsed data for the admin to review before creating
    return NextResponse.json({
      title,
      description,
      cover_image_url,
      author,
      artist,
      status,
      type,
      genres,
      alt_names,
      rating: 0,
      is_featured: false,
      is_popular: false,
      mangadex_id: mangaId,
    })
  } catch (err) {
    return handleError(err)
  }
}
