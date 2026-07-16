import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import type { AuthPayload, Role } from "./types"

const JWT_SECRET = process.env.JWT_SECRET

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET environment variable is not set")
}

const TOKEN_TTL = "7d"

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export function signToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET as string, { expiresIn: TOKEN_TTL })
}

export function verifyToken(token: string): AuthPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET as string)
    if (typeof decoded === "string") return null
    const { sub, email, role } = decoded as Record<string, unknown>
    if (typeof sub !== "string" || typeof email !== "string") return null
    return { sub, email, role: role as Role }
  } catch {
    return null
  }
}

/**
 * Extracts a bearer token from an Authorization header value.
 */
export function extractBearer(header: string | null | undefined): string | null {
  if (!header) return null
  const [scheme, value] = header.split(" ")
  if (scheme?.toLowerCase() !== "bearer" || !value) return null
  return value.trim()
}
