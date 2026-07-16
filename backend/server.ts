import dotenv from "dotenv"
dotenv.config({ path: `.env.${process.env.NODE_ENV || "development"}` })
import express from "express"
import { createServer } from "http"
import cors from "cors"
import helmet from "helmet"
import morgan from "morgan"
import rateLimit from "express-rate-limit"
import jwt from "jsonwebtoken"
import { authRouter } from "./routes/auth"
import { seriesRouter } from "./routes/series"
import { commentsRouter } from "./routes/comments"
import { chaptersRouter } from "./routes/chapters"
import { bannersRouter } from "./routes/banners"
import { usersRouter } from "./routes/users"
import { initSocket } from "./socket"


const app = express()
const server = createServer(app)
initSocket(server)
const PORT = process.env.PORT ?? 4000

app.use(helmet())
app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN?.split(",") ?? true,
    credentials: true,
  }),
)
app.use(express.json({ limit: "1mb" }))
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"))

// Maintenance Mode Middleware
app.use((req, res, next) => {
  if (process.env.MAINTENANCE_MODE === "true") {
    if (req.path === "/health" || req.path === "/api/auth/maintenance-bypass") {
      return next()
    }

    const cookieHeader = req.headers.cookie
    let isBypassed = false

    if (cookieHeader) {
      const cookies = Object.fromEntries(
        cookieHeader.split(";").map((c) => {
          const parts = c.split("=")
          return [parts[0].trim(), parts.slice(1).join("=")]
        })
      )

      const token = cookies["maintenance_bypass"]
      if (token) {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET || "fallback_secret")
          if (
            decoded &&
            typeof decoded === "object" &&
            "bypass" in decoded &&
            decoded.bypass === true
          ) {
            isBypassed = true
          }
        } catch {
          // Token is invalid/expired
        }
      }
    }

    if (!isBypassed) {
      return res.status(503).json({ error: "Site is under maintenance" })
    }
  }
  next()
})

// Rate limit auth endpoints more aggressively.
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 50, standardHeaders: true, legacyHeaders: false })
const apiLimiter = rateLimit({ windowMs: 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false })

app.get("/health", (_req, res) => res.json({ status: "ok" }))

app.use("/api/auth", authLimiter, authRouter)
app.use("/api/series", apiLimiter, seriesRouter)
app.use("/api/comments", apiLimiter, commentsRouter)
app.use("/api/chapters", apiLimiter, chaptersRouter)
app.use("/api/banners", apiLimiter, bannersRouter)
app.use("/api/users", apiLimiter, usersRouter)


// 404
app.use((_req, res) => res.status(404).json({ error: "Not found" }))

// Error handler
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[backend] error:", err)
  res.status(500).json({ error: "Internal server error" })
})

server.listen(PORT, () => {
  console.log(`[backend] listening on http://localhost:${PORT}`)
})

export default app
// reload triggered 2
