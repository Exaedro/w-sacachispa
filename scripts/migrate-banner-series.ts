import "dotenv/config"
import { sql } from "../lib/db"

/**
 * Add series_id column to chapter_banners table.
 * NULL = global banner (appears on all chapters).
 * Non-null = series-specific banner (only appears on chapters of that series).
 */
async function main() {
  console.log("[migrate] Adding series_id column to chapter_banners...")

  // Check if column already exists
  const existing = await sql`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'chapter_banners' AND column_name = 'series_id'
  `

  if (existing.length > 0) {
    console.log("[migrate] Column series_id already exists, skipping.")
    await sql.end()
    return
  }

  await sql`
    ALTER TABLE chapter_banners
    ADD COLUMN series_id UUID REFERENCES series(id) ON DELETE SET NULL DEFAULT NULL
  `

  // Optional: index for quick lookups
  await sql`
    CREATE INDEX IF NOT EXISTS idx_chapter_banners_series_id ON chapter_banners (series_id)
  `

  console.log("[migrate] Done! series_id column added to chapter_banners.")
  await sql.end()
}

main().catch((err) => {
  console.error("[migrate] failed:", err)
  process.exit(1)
})
