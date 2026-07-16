import "dotenv/config"
import { sql } from "../lib/db"
import { createUser, findUserByEmail } from "../lib/services/users"
import { createSeries, createChapter } from "../lib/services/series"

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? "admin@manga.local"
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "changeme123"
const ADMIN_USERNAME = process.env.SEED_ADMIN_USERNAME ?? "admin"

async function main() {
  console.log("[seed] starting...")

  // Admin user
  const existing = await findUserByEmail(ADMIN_EMAIL)
  if (existing) {
    console.log(`[seed] admin already exists: ${ADMIN_EMAIL}`)
  } else {
    await createUser({
      email: ADMIN_EMAIL,
      username: ADMIN_USERNAME,
      password: ADMIN_PASSWORD,
      role: "admin",
    })
    console.log(`[seed] created admin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`)
  }

  // Sample series (only if catalog is empty)
  const countRows = await sql<{ count: number }[]>`select count(*)::int as count from series`
  if ((countRows[0]?.count ?? 0) > 0) {
    console.log("[seed] series already present, skipping sample data")
    await sql.end()
    return
  }

  const samples = [
    {
      title: "Solo Ascension",
      description: "A weak hunter awakens a mysterious system that lets him grow without limits.",
      author: "Han Jae",
      artist: "Studio Reve",
      status: "ongoing" as const,
      type: "manhwa" as const,
      genres: ["Action", "Fantasy", "Adventure"],
      rating: 9.2,
      is_featured: true,
      is_popular: true,
      cover_image_url: "/covers/solo-ascension.png",
      chapters: 3,
    },
    {
      title: "Blade of the Drifting Petal",
      description: "A wandering swordsman seeks the truth behind a fallen empire.",
      author: "Mizuki Aoi",
      artist: "Mizuki Aoi",
      status: "ongoing" as const,
      type: "manga" as const,
      genres: ["Action", "Historical", "Drama"],
      rating: 8.7,
      is_featured: true,
      is_popular: true,
      cover_image_url: "/covers/blade-petal.png",
      chapters: 2,
    },
    {
      title: "Café of Second Chances",
      description: "A cozy slice-of-life about a café where regrets are gently mended.",
      author: "Lin Yu",
      artist: "Lin Yu",
      status: "completed" as const,
      type: "manhua" as const,
      genres: ["Slice of Life", "Romance", "Drama"],
      rating: 8.1,
      is_featured: false,
      is_popular: true,
      cover_image_url: "/covers/cafe-second-chances.png",
      chapters: 2,
    },
    {
      title: "Neon Vagrant",
      description: "In a rain-soaked megacity, a courier stumbles into a conspiracy.",
      author: "Park Sung",
      artist: "Glitch Works",
      status: "hiatus" as const,
      type: "webtoon" as const,
      genres: ["Sci-Fi", "Thriller", "Action"],
      rating: 8.9,
      is_featured: true,
      is_popular: false,
      cover_image_url: "/covers/neon-vagrant.png",
      chapters: 2,
    },
  ]

  // A public ImageChest gallery id used purely as demo content for the reader.
  const demoGallery = "v72wxd6jvr3"

  for (const s of samples) {
    const { chapters, ...input } = s
    const created = await createSeries({ ...input, slug: undefined } as never)
    for (let i = 1; i <= chapters; i++) {
      await createChapter(created.id, {
        chapter_number: i,
        title: `Chapter ${i}`,
        imagechest_gallery_id: demoGallery,
        page_count: 0,
      })
    }
    console.log(`[seed] created series: ${created.title} (${chapters} chapters)`)
  }

  console.log("[seed] done.")
  await sql.end()
}

main().catch((err) => {
  console.error("[seed] failed:", err)
  process.exit(1)
})
