import "dotenv/config"
import { sql } from "../lib/db"

async function main() {
  console.log("[migration] updating database schema...")

  try {
    // 1. Update users table
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_image_url TEXT`
    console.log("[migration] users table updated")

    // 2. Create comments table
    await sql`
      CREATE TABLE IF NOT EXISTS comments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        series_id UUID REFERENCES series(id) ON DELETE CASCADE,
        chapter_id UUID REFERENCES chapters(id) ON DELETE CASCADE,
        parent_id UUID REFERENCES comments(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        CONSTRAINT one_target CHECK (
          (series_id IS NOT NULL AND chapter_id IS NULL) OR
          (series_id IS NULL AND chapter_id IS NOT NULL)
        )
      )
    `
    await sql`CREATE INDEX IF NOT EXISTS idx_comments_series ON comments(series_id)`
    await sql`CREATE INDEX IF NOT EXISTS idx_comments_chapter ON comments(chapter_id)`
    await sql`CREATE INDEX IF NOT EXISTS idx_comments_parent ON comments(parent_id)`
    console.log("[migration] comments table created")

    // 3. Create reactions table
    await sql`
      CREATE TABLE IF NOT EXISTS comment_reactions (
        comment_id UUID NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        reaction TEXT NOT NULL,
        PRIMARY KEY (comment_id, user_id, reaction)
      )
    `
    console.log("[migration] comment_reactions table created")

    // 4. Create attachments table
    await sql`
      CREATE TABLE IF NOT EXISTS comment_attachments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        comment_id UUID NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
        url TEXT NOT NULL,
        x FLOAT DEFAULT 0,
        y FLOAT DEFAULT 0,
        width FLOAT DEFAULT 200,
        height FLOAT DEFAULT 200,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `
    console.log("[migration] comment_attachments table created")

    console.log("[migration] all updates completed successfully")
  } catch (err) {
    console.error("[migration] failed:", err)
    process.exit(1)
  } finally {
    await sql.end()
  }
}

main()
