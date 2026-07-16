import { sql } from "../db"
import type { Series } from "../types"

export interface SeriesInteraction {
  is_favorite: boolean
  status: string | null
  rating: number | null
}

const SERIES_COLUMNS = sql`
  id, title, slug, description, cover_image_url, banner_image_url, author, artist,
  status, type, genres, rating::float as rating, is_featured, is_popular,
  view_count::int as view_count, created_at, updated_at
`

export async function getUserSeriesInteraction(userId: string, seriesId: string): Promise<SeriesInteraction> {
  const rows = await sql<SeriesInteraction[]>`
    select is_favorite, status, rating
    from user_series_interactions
    where user_id = ${userId}::uuid and series_id = ${seriesId}::uuid
    limit 1
  `
  return rows[0] ?? { is_favorite: false, status: null, rating: null }
}

export async function upsertUserSeriesInteraction(
  userId: string,
  seriesId: string,
  params: Partial<SeriesInteraction>
): Promise<SeriesInteraction> {
  const current = await getUserSeriesInteraction(userId, seriesId)
  
  const is_favorite = params.is_favorite !== undefined ? params.is_favorite : current.is_favorite
  const status = params.status !== undefined ? params.status : current.status
  const rating = params.rating !== undefined ? params.rating : current.rating

  const rows = await sql<SeriesInteraction[]>`
    insert into user_series_interactions (user_id, series_id, is_favorite, status, rating, updated_at)
    values (${userId}::uuid, ${seriesId}::uuid, ${is_favorite}, ${status}, ${rating}, now())
    on conflict (user_id, series_id) do update set
      is_favorite = excluded.is_favorite,
      status = excluded.status,
      rating = excluded.rating,
      updated_at = now()
    returning is_favorite, status, rating
  `
  return rows[0]
}

export interface UserProfileDetails {
  stats: {
    readCount: number
    toReadCount: number
    favoritesCount: number
    activeDays: number
    ageDays: number
    readThisWeek: number
    hoursRead: number
    favoriteGenre: string
  }
  favorites: Series[]
  watchlist: (Series & { interaction_status: string })[]
  readingHistory: {
    chapter_id: string
    chapter_number: number
    chapter_title: string | null
    series_title: string
    series_slug: string
    series_cover: string | null
    read_at: string
  }[]
}

export async function getUserProfileDetails(userId: string): Promise<UserProfileDetails> {
  // 1. Read chapters count
  const readCountRow = await sql<{ count: number }[]>`
    select count(*)::int as count from user_read_chapters where user_id = ${userId}::uuid
  `
  const readCount = readCountRow[0]?.count ?? 0

  // 2. To Read count
  const toReadCountRow = await sql<{ count: number }[]>`
    select count(*)::int as count from user_series_interactions 
    where user_id = ${userId}::uuid and status = 'to_read'
  `
  const toReadCount = toReadCountRow[0]?.count ?? 0

  // 3. Favorites count
  const favoritesCountRow = await sql<{ count: number }[]>`
    select count(*)::int as count from user_series_interactions 
    where user_id = ${userId}::uuid and is_favorite = true
  `
  const favoritesCount = favoritesCountRow[0]?.count ?? 0

  // 4. Active days
  const activeDaysRow = await sql<{ count: number }[]>`
    select count(distinct read_at::date)::int as count from user_read_chapters 
    where user_id = ${userId}::uuid
  `
  const activeDays = Math.max(1, activeDaysRow[0]?.count ?? 0)

  // 5. Account age
  const userRow = await sql<{ created_at: string }[]>`
    select created_at from users where id = ${userId}::uuid limit 1
  `
  const createdAt = userRow[0]?.created_at ? new Date(userRow[0].created_at) : new Date()
  const ageMs = Date.now() - createdAt.getTime()
  const ageDays = Math.max(0, Math.floor(ageMs / (1000 * 60 * 60 * 24)))

  // 6. Read this week
  const readThisWeekRow = await sql<{ count: number }[]>`
    select count(*)::int as count from user_read_chapters 
    where user_id = ${userId}::uuid and read_at >= now() - interval '7 days'
  `
  const readThisWeek = readThisWeekRow[0]?.count ?? 0

  // 7. Hours read
  const hoursRead = Math.round((readCount * 0.15) * 10) / 10

  // 8. Favorite genre calculation
  const genresRow = await sql<{ genres: string[] }[]>`
    select s.genres 
    from user_read_chapters urc
    join chapters c on urc.chapter_id = c.id
    join series s on c.series_id = s.id
    where urc.user_id = ${userId}::uuid
    union all
    select s.genres
    from user_series_interactions usi
    join series s on usi.series_id = s.id
    where usi.user_id = ${userId}::uuid and (usi.is_favorite = true or usi.status is not null)
  `
  const genreCounts: Record<string, number> = {}
  for (const row of genresRow) {
    if (row.genres) {
      for (const g of row.genres) {
        genreCounts[g] = (genreCounts[g] || 0) + 1
      }
    }
  }
  let favoriteGenre = "None"
  let maxCount = 0
  for (const [g, count] of Object.entries(genreCounts)) {
    if (count > maxCount) {
      maxCount = count
      favoriteGenre = g
    }
  }
  if (favoriteGenre === "None" && genresRow.length === 0) {
    // If no reads, use a fallback
    favoriteGenre = "Ecchi"
  }

  const favorites = await sql<Series[]>`
    select s.id, s.title, s.slug, s.description, s.cover_image_url, s.banner_image_url, s.author, s.artist,
      s.status, s.type, s.genres, s.rating::float as rating, s.is_featured, s.is_popular,
      s.view_count::int as view_count, s.created_at, s.updated_at
    from series s
    join user_series_interactions usi on s.id = usi.series_id
    where usi.user_id = ${userId}::uuid and usi.is_favorite = true
    order by usi.updated_at desc
  `

  // 10. Watchlist series list
  const watchlist = await sql<(Series & { interaction_status: string })[]>`
    select s.id, s.title, s.slug, s.description, s.cover_image_url, s.banner_image_url, s.author, s.artist,
      s.status, s.type, s.genres, s.rating::float as rating, s.is_featured, s.is_popular,
      s.view_count::int as view_count, s.created_at, s.updated_at,
      usi.status as interaction_status
    from series s
    join user_series_interactions usi on s.id = usi.series_id
    where usi.user_id = ${userId}::uuid and usi.status is not null
    order by usi.updated_at desc
  `

  // 11. Reading history (last 6 read series with latest chapter)
  const readingHistory = await sql<UserProfileDetails["readingHistory"]>`
    select * from (
      select distinct on (s.id)
        urc.chapter_id, c.chapter_number::float as chapter_number, c.title as chapter_title,
        s.title as series_title, s.slug as series_slug, s.cover_image_url as series_cover,
        urc.read_at::text as read_at
      from user_read_chapters urc
      join chapters c on urc.chapter_id = c.id
      join series s on c.series_id = s.id
      where urc.user_id = ${userId}::uuid
      order by s.id, urc.read_at desc
    ) t
    order by read_at desc
    limit 6
  `

  return {
    stats: {
      readCount,
      toReadCount,
      favoritesCount,
      activeDays,
      ageDays,
      readThisWeek,
      hoursRead,
      favoriteGenre,
    },
    favorites,
    watchlist,
    readingHistory,
  }
}
