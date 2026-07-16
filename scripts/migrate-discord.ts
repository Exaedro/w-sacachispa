import "dotenv/config"
import { sql } from "../lib/db"

async function main() {
  console.log("[migrate] Running Discord OAuth schema updates...")

  // 1. Check and add discord_id column
  const existingDiscordId = await sql`
    SELECT column_name FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'discord_id'
  `

  if (existingDiscordId.length === 0) {
    await sql`
      ALTER TABLE users
      ADD COLUMN discord_id TEXT DEFAULT NULL
    `
    console.log("[migrate] Added discord_id column.")
  } else {
    console.log("[migrate] discord_id column already exists.")
  }

  // 2. Make password_hash nullable
  await sql`
    ALTER TABLE users
    ALTER COLUMN password_hash DROP NOT NULL
  `
  console.log("[migrate] Made password_hash column nullable.")

  // 3. Create unique index on discord_id
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS users_discord_id_idx ON users(discord_id)
  `
  console.log("[migrate] Created unique index on discord_id.")

  console.log("[migrate] Discord schema migration done!")
  await sql.end()
}

main().catch((err) => {
  console.error("[migrate] failed:", err)
  process.exit(1)
})
