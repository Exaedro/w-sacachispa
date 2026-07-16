import "dotenv/config"
import { sql } from "../lib/db"

async function main() {
  console.log("[migrate] Creating user_read_chapters table...")

  await sql`
    CREATE TABLE IF NOT EXISTS user_read_chapters (
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      chapter_id UUID NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
      read_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (user_id, chapter_id)
    )
  `

  await sql`
    CREATE INDEX IF NOT EXISTS idx_user_read_chapters_user ON user_read_chapters(user_id)
  `

  console.log("[migrate] user_read_chapters table created successfully.")
  await sql.end()
}

main().catch((err) => {
  console.error("[migrate] failed:", err)
  process.exit(1)
})
