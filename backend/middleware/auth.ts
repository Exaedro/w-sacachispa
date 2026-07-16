import type { NextFunction, Request, Response } from "express"
import { extractBearer, verifyToken } from "../../lib/auth"
import type { AuthPayload } from "../../lib/types"

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthPayload
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  let token = extractBearer(req.headers.authorization)
  if (!token && typeof req.query.token === "string") {
    token = req.query.token
  }
  if (token) {
    const payload = verifyToken(token)
    if (payload) req.auth = payload
  }
  next()
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) {
    return res.status(401).json({ error: "Authentication required" })
  }
  next()
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) {
    return res.status(401).json({ error: "Authentication required" })
  }
  if (req.auth.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" })
  }
  next()
}
