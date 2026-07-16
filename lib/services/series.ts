import { sql } from "../db"
import { buildCubariUrl, normalizeGalleryId, slugify } from "../cubari"
import type { Chapter, Paginated, Series, SeriesWithChapters } from "../types"
import type { ChapterInput, SeriesInput } from "../validation"

const SERIES_COLUMNS = sql`
  id, title, slug, description, cover_image_url, banner_image_url, author, artist,
  status, type, genres, rating::float as rating, is_featured, is_popular,
  view_count::int as view_count, alt_names, created_at, updated_at
`

export interface ListSeriesParams {
  page?: number
  pageSize?: number
  search?: string
  status?: string
  type?: string
  genre?: string
  sort?: "latest" | "popular" | "rating" | "title" | "oldest"
  featured?: boolean
  popular?: boolean
  skipCount?: boolean
}

export async function listSeries(params: ListSeriesParams = {}): Promise<Paginated<Series>> {
  const page = Math.max(1, params.page ?? 1)
  const pageSize = Math.min(60, Math.max(1, params.pageSize ?? 24))
  const offset = (page - 1) * pageSize

  const conditions: ReturnType<typeof sql>[] = []
  if (params.search) {
    const q = `%${params.search}%`
    conditions.push(sql`(title ilike ${q} or author ilike ${q} or artist ilike ${q})`)
  }
  if (params.status) conditions.push(sql`status = ${params.status}`)
  if (params.type) conditions.push(sql`type = ${params.type}`)
  if (params.genre) conditions.push(sql`${params.genre} = any(genres)`)
  if (params.featured) conditions.push(sql`is_featured = true`)
  if (params.popular) conditions.push(sql`is_popular = true`)

  let where = sql``
  if (conditions.length > 0) {
    where = sql`where ${conditions.reduce((acc, c, i) => (i === 0 ? c : sql`${acc} and ${c}`))}`
  }

  let order = sql`order by created_at desc`
  switch (params.sort) {
    case "popular":
      order = sql`order by view_count desc, created_at desc`
      break
    case "rating":
      order = sql`order by rating desc, created_at desc`
      break
    case "title":
      order = sql`order by title asc`
      break
    case "oldest":
      order = sql`order by created_at asc`
      break
  }

  const itemsPromise = sql<Series[]>`select ${SERIES_COLUMNS} from series ${where} ${order} limit ${pageSize} offset ${offset}`
  const countPromise = params.skipCount 
    ? Promise.resolve([{ count: 0 }])
    : sql<{ count: number }[]>`select count(*)::int as count from series ${where}`

  const [items, countRows] = await Promise.all([itemsPromise, countPromise])

  const total = countRows[0]?.count ?? 0
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export async function listAllGenres(): Promise<string[]> {
  const rows = await sql<{ genre: string }[]>`
    select distinct unnest(genres) as genre from series order by genre
  `
  return rows.map(r => r.genre)
}

export async function getSeriesBySlug(slug: string): Promise<SeriesWithChapters | null> {
  const rows = await sql<Series[]>`select ${SERIES_COLUMNS} from series where slug = ${slug} limit 1`
  const series = rows[0]
  if (!series) return null
  const chapters = await listChapters(series.id)
  return { ...series, chapters, chapter_count: chapters.length }
}

export async function getSeriesById(id: string): Promise<SeriesWithChapters | null> {
  const rows = await sql<Series[]>`select ${SERIES_COLUMNS} from series where id = ${id}::uuid limit 1`
  const series = rows[0]
  if (!series) return null
  const chapters = await listChapters(series.id)
  return { ...series, chapters, chapter_count: chapters.length }
}

export async function incrementViewCount(id: string): Promise<void> {
  await sql`update series set view_count = view_count + 1 where id = ${id}::uuid`
}

export async function getRelatedSeries(series: Series, limit = 6): Promise<Series[]> {
  if (series.genres.length === 0) {
    return sql<Series[]>`
      select ${SERIES_COLUMNS} from series
      where id != ${series.id} and type = ${series.type}
      order by view_count desc limit ${limit}
    `
  }
  return sql<Series[]>`
    select ${SERIES_COLUMNS},
      cardinality(array(select unnest(genres) intersect select unnest(${series.genres}::text[]))) as overlap
    from series
    where id != ${series.id} and genres && ${series.genres}::text[]
    order by overlap desc, view_count desc
    limit ${limit}
  `
}

export async function listAllSlugs(): Promise<{ slug: string; updated_at: string }[]> {
  return sql<{ slug: string; updated_at: string }[]>`select slug, updated_at from series`
}

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || "series"
  let candidate = root
  let n = 1
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const rows = excludeId
      ? await sql<{ id: string }[]>`select id from series where slug = ${candidate} and id != ${excludeId} limit 1`
      : await sql<{ id: string }[]>`select id from series where slug = ${candidate} limit 1`
    if (rows.length === 0) return candidate
    n += 1
    candidate = `${root}-${n}`
  }
}

export async function createSeries(input: SeriesInput): Promise<Series> {
  const slug = await uniqueSlug(input.slug || input.title)
  const cover = input.cover_image_url || null
  const banner = input.banner_image_url || null
  const altNames = input.alt_names ? JSON.stringify(input.alt_names) : '{"es":[],"ja":[],"en":[]}'
  const rows = await sql<Series[]>`
    insert into series (title, slug, description, cover_image_url, banner_image_url, author, artist, status, type, genres, rating, is_featured, is_popular, alt_names)
    values (
      ${input.title}, ${slug}, ${input.description ?? null}, ${cover}, ${banner},
      ${input.author ?? null}, ${input.artist ?? null}, ${input.status}, ${input.type},
      ${input.genres}, ${input.rating}, ${input.is_featured}, ${input.is_popular}, ${altNames}::jsonb
    )
    returning ${SERIES_COLUMNS}
  `
  return rows[0]
}

export async function updateSeries(id: string, input: SeriesInput): Promise<Series | null> {
  const slug = await uniqueSlug(input.slug || input.title, id)
  const cover = input.cover_image_url || null
  const banner = input.banner_image_url || null
  const altNames = input.alt_names ? JSON.stringify(input.alt_names) : '{"es":[],"ja":[],"en":[]}'
  const rows = await sql<Series[]>`
    update series set
      title = ${input.title}, slug = ${slug}, description = ${input.description ?? null},
      cover_image_url = ${cover}, banner_image_url = ${banner}, author = ${input.author ?? null}, artist = ${input.artist ?? null},
      status = ${input.status}, type = ${input.type}, genres = ${input.genres},
      rating = ${input.rating}, is_featured = ${input.is_featured}, is_popular = ${input.is_popular},
      alt_names = ${altNames}::jsonb
    where id = ${id}::uuid
    returning ${SERIES_COLUMNS}
  `
  return rows[0] ?? null
}

export async function deleteSeries(id: string): Promise<{ ok: boolean; chapters: Chapter[] }> {
  // Fetch all chapters first so we can clean up B2 pages
  const chapters = await listChapters(id)
  const rows = await sql`delete from series where id = ${id}::uuid returning id`
  return { ok: rows.length > 0, chapters }
}

// ---------- Chapters ----------

export async function listChapters(seriesId: string): Promise<Chapter[]> {
  return sql<Chapter[]>`
    select id, series_id, chapter_number::float as chapter_number, title,
      imagechest_gallery_id, cubari_url, page_count, created_at, updated_at,
      source_type, pages
    from chapters where series_id = ${seriesId}::uuid
    order by chapter_number asc
  `
}

export async function getRecentChapters(limit = 12): Promise<import("../types").RecentChapter[]> {
  return sql<import("../types").RecentChapter[]>`
    select 
      c.id, c.series_id, c.chapter_number::float as chapter_number, c.title, c.created_at,
      s.title as series_title, s.slug as series_slug, s.cover_image_url as series_cover
    from chapters c
    join series s on c.series_id = s.id
    order by c.created_at desc
    limit ${limit}
  `
}

export async function getChapter(seriesId: string, chapterNumber: number): Promise<Chapter | null> {
  const rows = await sql<Chapter[]>`
    select id, series_id, chapter_number::float as chapter_number, title,
      imagechest_gallery_id, cubari_url, page_count, created_at, updated_at,
      source_type, pages
    from chapters where series_id = ${seriesId}::uuid and chapter_number = ${chapterNumber} limit 1
  `
  return rows[0] ?? null
}

export async function createChapter(seriesId: string, input: ChapterInput): Promise<Chapter> {
  let galleryId = null
  let cubari = null
  
  if (input.source_type === "imagechest" && input.imagechest_gallery_id) {
    galleryId = normalizeGalleryId(input.imagechest_gallery_id)
    cubari = buildCubariUrl(galleryId)
  }

  const rows = await sql<Chapter[]>`
    insert into chapters (series_id, chapter_number, title, imagechest_gallery_id, cubari_url, page_count, source_type, pages)
    values (
      ${seriesId}::uuid, ${input.chapter_number}, ${input.title ?? null}, 
      ${galleryId}, ${cubari}, ${input.page_count}, 
      ${input.source_type ?? "imagechest"}, ${input.pages ?? []}
    )
    on conflict (series_id, chapter_number) do update set
      title = excluded.title,
      imagechest_gallery_id = excluded.imagechest_gallery_id,
      cubari_url = excluded.cubari_url,
      page_count = excluded.page_count,
      source_type = excluded.source_type,
      pages = excluded.pages
    returning id, series_id, chapter_number::float as chapter_number, title,
      imagechest_gallery_id, cubari_url, page_count, created_at, updated_at,
      source_type, pages
  `
  return rows[0]
}

export async function bulkCreateChapters(seriesId: string, inputs: ChapterInput[]): Promise<number> {
  let count = 0
  for (const input of inputs) {
    await createChapter(seriesId, input)
    count += 1
  }
  return count
}

export async function deleteChapter(id: string): Promise<Chapter | null> {
  const rows = await sql<Chapter[]>`
    delete from chapters where id = ${id}::uuid
    returning id, series_id, chapter_number::float, title,
      imagechest_gallery_id, cubari_url, page_count, created_at, updated_at,
      source_type, pages
  `
  return rows[0] ?? null
}

export async function getChapterById(id: string): Promise<Chapter | null> {
  const rows = await sql<Chapter[]>`
    select id, series_id, chapter_number::float as chapter_number, title,
      imagechest_gallery_id, cubari_url, page_count, created_at, updated_at,
      source_type, pages
    from chapters where id = ${id}::uuid limit 1
  `
  return rows[0] ?? null
}

export interface UpdateChapterInput {
  title?: string | null
  chapter_number?: number
  pages?: string[]
  page_count?: number
}

export async function updateChapter(id: string, input: UpdateChapterInput): Promise<Chapter | null> {
  const rows = await sql<Chapter[]>`
    update chapters set
      title = coalesce(${input.title !== undefined ? input.title : null}, title),
      chapter_number = coalesce(${input.chapter_number ?? null}, chapter_number),
      pages = coalesce(${input.pages ?? null}, pages),
      page_count = coalesce(${input.page_count ?? null}, page_count),
      updated_at = now()
    where id = ${id}::uuid
    returning id, series_id, chapter_number::float as chapter_number, title,
      imagechest_gallery_id, cubari_url, page_count, created_at, updated_at,
      source_type, pages
  `
  return rows[0] ?? null
}
