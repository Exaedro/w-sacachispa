import type { Banner, Chapter, CommentActivity, Paginated, Series, SeriesWithChapters, User } from "./types"

/**
 * Base URL for the data API.
 * - When NEXT_PUBLIC_API_BASE_URL is set (e.g. the standalone Express backend),
 *   requests go there.
 * - Otherwise we use same-origin Next.js route handlers under /api.
 */
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || ""

const TOKEN_KEY = "mv_token"

export function getToken(): string | null {
  if (typeof window === "undefined") return null
  return window.localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (typeof window === "undefined") return
  if (token) window.localStorage.setItem(TOKEN_KEY, token)
  else window.localStorage.removeItem(TOKEN_KEY)
}

export class ApiClientError extends Error {
  status: number
  details?: unknown
  constructor(status: number, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.details = details
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers = new Headers(options.headers)
  if (!headers.has("Content-Type") && options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json")
  }
  if (token) headers.set("Authorization", `Bearer ${token}`)

  const res = await fetch(`${API_BASE}/api${path}`, { ...options, headers })
  const isJson = res.headers.get("content-type")?.includes("application/json")
  const data = isJson ? await res.json() : null

  if (!res.ok) {
    throw new ApiClientError(res.status, data?.error || `Request failed (${res.status})`, data?.details)
  }
  return data as T
}

export const api = {
  // Auth
  register: (body: { email: string; username: string; password: string }) =>
    request<{ user: User; token: string }>("/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request<{ user: User; token: string }>("/auth/login", { method: "POST", body: JSON.stringify(body) }),
  me: () => request<{ user: User }>("/auth/me"),

  // Series
  listSeries: (query: string) => request<Paginated<Series>>(`/series${query ? `?${query}` : ""}`),
  listGenres: () => request<{ genres: string[] }>("/series/meta/genres"),
  getSeries: (id: string) => request<{ series: SeriesWithChapters }>(`/series/${id}`),
  createSeries: (body: unknown) => request<{ series: Series }>("/series", { method: "POST", body: JSON.stringify(body) }),
  updateSeries: (id: string, body: unknown) =>
    request<{ series: Series }>(`/series/${id}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteSeries: (id: string) => request<{ success: boolean }>(`/series/${id}`, { method: "DELETE" }),
  importFromMangaDex: (mangadexId: string) =>
    request<any>(`/admin/mangadex-import?id=${encodeURIComponent(mangadexId)}`),

  // Upload
  getPresignedUrl: (folder: string, contentType: string) =>
    request<{ url: string; key: string; publicUrl: string }>("/upload/presigned-url", {
      method: "POST",
      body: JSON.stringify({ folder, contentType }),
    }),
  uploadFileContent: (formData: FormData) =>
    request<{ publicUrl: string; key: string }>("/upload/file", {
      method: "POST",
      body: formData,
    }),

  // Chapters
  listChapters: (seriesId: string) => request<{ chapters: Chapter[] }>(`/series/${seriesId}/chapters`),
  createChapter: (seriesId: string, body: unknown) =>
    request<{ chapter: Chapter }>(`/series/${seriesId}/chapters`, { method: "POST", body: JSON.stringify(body) }),
  bulkChapters: (seriesId: string, chapters: unknown[]) =>
    request<{ count: number }>(`/series/${seriesId}/chapters/bulk`, {
      method: "POST",
      body: JSON.stringify({ chapters }),
    }),
  deleteChapter: (chapterId: string) =>
    request<{ success: boolean }>(`/chapters/${chapterId}`, { method: "DELETE" }),

  // Banners
  listBanners: (seriesId?: string) =>
    request<{ banners: Banner[] }>(`/banners${seriesId ? `?series_id=${seriesId}` : ""}`),
  createBanner: (body: { image_url: string; link_url?: string; position: "start" | "end"; sort_order?: number; series_id?: string | null }) =>
    request<{ banner: Banner }>("/banners", { method: "POST", body: JSON.stringify(body) }),
  updateBanner: (id: string, body: Partial<Banner>) =>
    request<{ banner: Banner }>(`/banners/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteBanner: (id: string) =>
    request<{ success: boolean }>(`/banners/${id}`, { method: "DELETE" }),

  // Series list (all, no pagination — for dropdowns)
  listAllSeries: () =>
    request<Paginated<Series>>("/series?pageSize=60&skipCount=true"),

  // Chapter update
  updateChapter: (chapterId: string, body: unknown) =>
    request<{ chapter: Chapter }>(`/chapters/${chapterId}`, { method: "PATCH", body: JSON.stringify(body) }),

  // User Profiles
  getUserProfile: (username: string) =>
    request<{ user: User; comments: CommentActivity[] }>(`/users/${username}`),
  updateUserProfile: (body: { username: string; bio: string | null; profile_image_url: string | null; banner_image_url: string | null }) =>
    request<{ user: User }>("/users/me", { method: "PATCH", body: JSON.stringify(body) }),
  updateUserImages: (body: { profile_image_url?: string | null; banner_image_url?: string | null }) =>
    request<{ user: User }>("/users/me/images", { method: "PATCH", body: JSON.stringify(body) }),

  // Read Chapters Tracking
  markChapterAsRead: (chapterId: string) =>
    request<{ success: boolean }>(`/chapters/${chapterId}/read`, { method: "POST" }),
  unmarkChapterAsRead: (chapterId: string) =>
    request<{ success: boolean }>(`/chapters/${chapterId}/read`, { method: "DELETE" }),
  getReadChapters: () =>
    request<{ chapterIds: string[] }>("/users/me/read-chapters"),
  getUserProfileDetails: (username: string) =>
    request<any>(`/users/${username}/profile-details`),
  getSeriesInteraction: (seriesId: string) =>
    request<{ is_favorite: boolean; status: string | null; rating: number | null }>(`/users/me/interactions/${seriesId}`),
  updateSeriesInteraction: (seriesId: string, body: { is_favorite?: boolean; status?: string | null; rating?: number | null }) =>
    request<{ is_favorite: boolean; status: string | null; rating: number | null }>(`/users/me/interactions/${seriesId}`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  unlinkDiscord: () =>
    request<{ success: boolean; user: User }>("/auth/discord/unlink", { method: "POST" }),
}

