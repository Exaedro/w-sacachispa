import "dotenv/config"
import { sql } from "../lib/db"

async function main() {
  console.log("[migrate] Creating user_series_interactions table...")

  await sql`
    CREATE TABLE IF NOT EXISTS user_series_interactions (
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      series_id UUID NOT NULL REFERENCES series(id) ON DELETE CASCADE,
      is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
      status TEXT DEFAULT NULL,
      rating INTEGER DEFAULT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (user_id, series_id)
    )
  `

  await sql`
    CREATE INDEX IF NOT EXISTS idx_user_series_interactions_user ON user_series_interactions(user_id)
  `

  console.log("[migrate] user_series_interactions table created successfully.")
  await sql.end()
}

main().catch((err) => {
  console.error("[migrate] failed:", err)
  process.exit(1)
})
