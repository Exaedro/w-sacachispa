import { sql } from "../db"
import { hashPassword, verifyPassword } from "../auth"
import type { User, UserWithHash } from "../types"

const USER_COLUMNS = sql`id, email, username, role, profile_image_url, bio, banner_image_url, discord_id, created_at, updated_at`

export async function findUserByEmail(email: string): Promise<UserWithHash | null> {
  const rows = await sql<UserWithHash[]>`
    select id, email, username, password_hash, role, profile_image_url, bio, banner_image_url, discord_id, created_at, updated_at
    from users where email = ${email.toLowerCase()} limit 1
  `
  return rows[0] ?? null
}

export async function findUserByDiscordId(discordId: string): Promise<User | null> {
  const rows = await sql<User[]>`
    select ${USER_COLUMNS}
    from users where discord_id = ${discordId} limit 1
  `
  return rows[0] ?? null
}

export async function findUserById(id: string): Promise<User | null> {
  const rows = await sql<User[]>`
    select ${USER_COLUMNS}
    from users where id = ${id}::uuid limit 1
  `
  return rows[0] ?? null
}

export async function findUserByUsername(username: string): Promise<User | null> {
  const rows = await sql<User[]>`
    select ${USER_COLUMNS}
    from users where username = ${username} limit 1
  `
  return rows[0] ?? null
}

export async function createUser(params: {
  email: string
  username: string
  password?: string
  role?: "user" | "admin"
  discord_id?: string | null
  profile_image_url?: string | null
  banner_image_url?: string | null
}): Promise<User> {
  const password_hash = params.password ? await hashPassword(params.password) : null
  const rows = await sql<User[]>`
    insert into users (email, username, password_hash, role, discord_id, profile_image_url, banner_image_url)
    values (
      ${params.email.toLowerCase()},
      ${params.username},
      ${password_hash},
      ${params.role ?? "user"},
      ${params.discord_id ?? null},
      ${params.profile_image_url ?? null},
      ${params.banner_image_url ?? null}
    )
    returning ${USER_COLUMNS}
  `
  return rows[0]
}

export async function validateCredentials(email: string, password: string): Promise<User | null> {
  const user = await findUserByEmail(email)
  if (!user || !user.password_hash) return null
  const ok = await verifyPassword(password, user.password_hash)
  if (!ok) return null
  const { password_hash, ...safe } = user
  return safe
}

export async function linkDiscordAccount(
  userId: string,
  discordId: string,
  profileImageUrl?: string | null,
  bannerImageUrl?: string | null
): Promise<User | null> {
  const rows = await sql<User[]>`
    update users set
      discord_id = ${discordId},
      profile_image_url = coalesce(profile_image_url, ${profileImageUrl ?? null}),
      banner_image_url = coalesce(banner_image_url, ${bannerImageUrl ?? null}),
      updated_at = now()
    where id = ${userId}::uuid
    returning ${USER_COLUMNS}
  `
  return rows[0] ?? null
}

export async function unlinkDiscordAccount(userId: string): Promise<User | null> {
  const rows = await sql<User[]>`
    update users set
      discord_id = null,
      updated_at = now()
    where id = ${userId}::uuid
    returning ${USER_COLUMNS}
  `
  return rows[0] ?? null
}

export async function updateUserProfile(id: string, params: {
  username: string
  bio: string | null
  profile_image_url: string | null
  banner_image_url: string | null
}): Promise<User> {
  const rows = await sql<User[]>`
    update users set
      username = ${params.username},
      bio = ${params.bio},
      profile_image_url = ${params.profile_image_url},
      banner_image_url = ${params.banner_image_url},
      updated_at = now()
    where id = ${id}::uuid
    returning ${USER_COLUMNS}
  `
  return rows[0]
}

export async function isUsernameTaken(username: string, excludeUserId?: string): Promise<boolean> {
  const rows = excludeUserId
    ? await sql`select 1 from users where username = ${username} and id != ${excludeUserId}::uuid`
    : await sql`select 1 from users where username = ${username}`
  return rows.length > 0
}

export async function markChapterAsRead(userId: string, chapterId: string): Promise<void> {
  await sql`
    insert into user_read_chapters (user_id, chapter_id)
    values (${userId}::uuid, ${chapterId}::uuid)
    on conflict (user_id, chapter_id) do update set read_at = now()
  `
}

export async function unmarkChapterAsRead(userId: string, chapterId: string): Promise<void> {
  await sql`
    delete from user_read_chapters
    where user_id = ${userId}::uuid and chapter_id = ${chapterId}::uuid
  `
}

export async function getUserReadChapterIds(userId: string): Promise<string[]> {
  const rows = await sql<{ chapter_id: string }[]>`
    select chapter_id from user_read_chapters
    where user_id = ${userId}::uuid
  `
  return rows.map((r) => r.chapter_id)
}

