import "dotenv/config"
import { sql } from "../lib/db"

async function main() {
  console.log("[migrate] Adding alt_names column to series...")

  const existing = await sql`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'series' AND column_name = 'alt_names'
  `

  if (existing.length === 0) {
    // alt_names is a JSONB column storing: { es: string[], ja: string[], en: string[] }
    await sql`
      ALTER TABLE series
      ADD COLUMN alt_names JSONB DEFAULT '{"es":[],"ja":[],"en":[]}'::jsonb
    `
    console.log("[migrate] Added alt_names column.")
  } else {
    console.log("[migrate] alt_names column already exists.")
  }

  console.log("[migrate] alt_names migration done!")
  await sql.end()
}

main().catch((err) => {
  console.error("[migrate] failed:", err)
  process.exit(1)
})
