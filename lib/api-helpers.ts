import { NextResponse } from "next/server"
import { verifyToken, extractBearer } from "@/lib/auth"
import type { AuthPayload } from "@/lib/types"
import { findUserById } from "@/lib/services/users"

export function getBearer(req: Request): string | null {
  return extractBearer(req.headers.get("authorization"))
}

export function requireAuth(req: Request): AuthPayload {
  const token = getBearer(req)
  if (!token) throw new ApiError(401, "Authentication required")
  const payload = verifyToken(token)
  if (!payload) throw new ApiError(401, "Invalid or expired token")
  return payload
}

export async function requireAdmin(req: Request): Promise<AuthPayload> {
  const payload = requireAuth(req)
  if (payload.role !== "admin") {
    const user = await findUserById(payload.sub)
    if (!user || user.role !== "admin") {
      throw new ApiError(403, "Admin access required")
    }
    return { ...payload, role: "admin" }
  }
  return payload
}

export class ApiError extends Error {
  status: number
  details?: unknown
  constructor(status: number, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.details = details
  }
}

export function handleError(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message, details: err.details }, { status: err.status })
  }
  console.log("[v0] API error:", err)
  const message = err instanceof Error ? err.message : "Internal server error"
  return NextResponse.json({ error: message }, { status: 500 })
}
