import { z } from "zod"

export const registerSchema = z.object({
  email: z.string().email(),
  username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9_]+$/, "Letters, numbers and underscores only"),
  password: z.string().min(8).max(128),
})

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

export const seriesStatus = z.enum(["ongoing", "completed", "hiatus", "cancelled"])
export const seriesType = z.enum(["manga", "manhwa", "manhua", "webtoon"])

export const altNamesSchema = z.object({
  es: z.array(z.string().max(300)).default([]),
  ja: z.array(z.string().max(300)).default([]),
  en: z.array(z.string().max(300)).default([]),
}).optional().nullable()

export const seriesInputSchema = z.object({
  title: z.string().min(1).max(300),
  slug: z.string().min(1).max(300).optional(),
  description: z.string().max(5000).optional().nullable(),
  cover_image_url: z.string().url().optional().nullable().or(z.literal("")),
  banner_image_url: z.string().url().optional().nullable().or(z.literal("")),
  author: z.string().max(200).optional().nullable(),
  artist: z.string().max(200).optional().nullable(),
  status: seriesStatus.default("ongoing"),
  type: seriesType.default("manga"),
  genres: z.array(z.string().max(50)).default([]),
  rating: z.coerce.number().min(0).max(10).default(0),
  is_featured: z.boolean().default(false),
  is_popular: z.boolean().default(false),
  alt_names: altNamesSchema,
})

export const chapterInputSchema = z.object({
  chapter_number: z.coerce.number().min(0),
  title: z.string().max(300).optional().nullable(),
  imagechest_gallery_id: z.string().max(200).optional().nullable(),
  page_count: z.coerce.number().int().min(0).default(0),
  source_type: z.enum(["imagechest", "upload"]).default("imagechest"),
  pages: z.array(z.string().url()).default([]),
})

export const bulkChapterSchema = z.object({
  chapters: z.array(chapterInputSchema).min(1).max(500),
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type SeriesInput = z.infer<typeof seriesInputSchema>
export type ChapterInput = z.infer<typeof chapterInputSchema>
