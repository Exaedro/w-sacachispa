export type Role = "user" | "admin"

export type SeriesStatus = "ongoing" | "completed" | "hiatus" | "cancelled"
export type SeriesType = "manga" | "manhwa" | "manhua" | "webtoon"

export interface User {
  id: string
  email: string
  username: string
  role: Role
  profile_image_url: string | null
  bio: string | null
  banner_image_url: string | null
  discord_id?: string | null
  created_at: string
  updated_at: string
}

export interface UserWithHash extends User {
  password_hash: string | null
}

export interface CommentActivity {
  id: string
  content: string
  created_at: string
  target_type: "series" | "chapter"
  series_title: string
  series_slug: string
  chapter_number: number | null
  chapter_title: string | null
}


export interface AltNames {
  es: string[]
  ja: string[]
  en: string[]
}

export interface Series {
  id: string
  title: string
  slug: string
  description: string | null
  cover_image_url: string | null
  banner_image_url: string | null
  author: string | null
  artist: string | null
  status: SeriesStatus
  type: SeriesType
  genres: string[]
  rating: number
  is_featured: boolean
  is_popular: boolean
  view_count: number
  alt_names: AltNames | null
  created_at: string
  updated_at: string
}

export interface Chapter {
  id: string
  series_id: string
  chapter_number: number
  title: string | null
  imagechest_gallery_id: string | null
  cubari_url: string | null
  page_count: number
  source_type: "imagechest" | "upload"
  pages: string[]
  created_at: string
  updated_at: string
}

export interface SeriesWithChapters extends Series {
  chapters: Chapter[]
  chapter_count: number
}

export interface RecentChapter {
  id: string
  series_id: string
  chapter_number: number
  title: string | null
  created_at: string
  series_title: string
  series_slug: string
  series_cover: string | null
}

export interface AuthPayload {
  sub: string
  email: string
  role: Role
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface Banner {
  id: string
  image_url: string
  link_url: string | null
  position: "start" | "end"
  is_active: boolean
  sort_order: number
  series_id: string | null
  series_title?: string | null
  created_at: string
  updated_at: string
}

export interface Comment {
  id: string
  user_id: string
  series_id: string | null
  chapter_id: string | null
  parent_id: string | null
  content: string
  created_at: string
  updated_at: string
  is_edited?: boolean
  deleted_by_admin?: boolean
  user?: {
    username: string
    profile_image_url: string | null
    role?: Role
  }
  replies?: Comment[]
  reply_count?: number
  reactions?: Record<string, number>
  user_reaction?: string | null
  attachments?: CommentAttachment[]
}

export interface CommentReaction {
  comment_id: string
  user_id: string
  reaction: string
}

export interface CommentAttachment {
  id: string
  comment_id: string
  url: string
  x: number
  y: number
  width: number
  height: number
  created_at: string
}
