import "dotenv/config"
import { sql } from "../lib/db"

async function main() {
  console.log("[migrate] Adding bio and banner_image_url columns to users...")

  // Check if columns exist
  const existingBio = await sql`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'bio'
  `

  if (existingBio.length === 0) {
    await sql`
      ALTER TABLE users
      ADD COLUMN bio TEXT DEFAULT NULL
    `
    console.log("[migrate] Added bio column.")
  } else {
    console.log("[migrate] bio column already exists.")
  }

  const existingBanner = await sql`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'banner_image_url'
  `

  if (existingBanner.length === 0) {
    await sql`
      ALTER TABLE users
      ADD COLUMN banner_image_url TEXT DEFAULT NULL
    `
    console.log("[migrate] Added banner_image_url column.")
  } else {
    console.log("[migrate] banner_image_url column already exists.")
  }

  console.log("[migrate] User profiles migration done!")
  await sql.end()
}

main().catch((err) => {
  console.error("[migrate] failed:", err)
  process.exit(1)
})
