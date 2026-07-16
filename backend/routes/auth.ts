import { Router } from "express"
import type { Request, Response } from "express"
import jwt from "jsonwebtoken"
import { loginSchema, registerSchema } from "../../lib/validation"
import { 
  createUser, 
  findUserByEmail, 
  validateCredentials, 
  findUserById, 
  findUserByDiscordId, 
  linkDiscordAccount, 
  isUsernameTaken,
  unlinkDiscordAccount
} from "../../lib/services/users"
import { signToken, verifyToken } from "../../lib/auth"
import { authenticate, requireAuth } from "../middleware/auth"

export const authRouter = Router()

authRouter.post("/discord/unlink", authenticate, requireAuth, async (req: Request, res: Response) => {
  const user = await unlinkDiscordAccount(req.auth!.sub)
  if (!user) return res.status(404).json({ error: "User not found" })
  res.json({ success: true, user })
})

authRouter.post("/register", async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input", details: parsed.error.flatten() })
  }
  const { email, username, password } = parsed.data
  const existing = await findUserByEmail(email)
  if (existing) {
    return res.status(409).json({ error: "Email already registered" })
  }
  const user = await createUser({ email, username, password })
  const token = signToken({ sub: user.id, email: user.email, role: user.role })
  res.status(201).json({ user, token })
})

authRouter.post("/login", async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input" })
  }
  const { email, password } = parsed.data
  const user = await validateCredentials(email, password)
  if (!user) {
    return res.status(401).json({ error: "Invalid email or password" })
  }
  const token = signToken({ sub: user.id, email: user.email, role: user.role })
  res.json({ user, token })
})

authRouter.get("/me", authenticate, requireAuth, async (req: Request, res: Response) => {
  const user = await findUserById(req.auth!.sub)
  if (!user) return res.status(404).json({ error: "User not found" })
  res.json({ user })
})

authRouter.get("/discord", (req: Request, res: Response) => {
  const clientId = process.env.DISCORD_CLIENT_ID
  const redirectUri = process.env.DISCORD_REDIRECT_URI
  if (!clientId || !redirectUri) {
    return res.status(500).json({ error: "Discord OAuth is not configured on the server." })
  }

  const token = req.query.token as string | undefined
  const state = token ? `link:${token}` : "login"

  const discordAuthUrl = `https://discord.com/api/oauth2/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=identify+email&state=${state}`
  res.redirect(discordAuthUrl)
})

authRouter.get("/discord/callback", async (req: Request, res: Response) => {
  const code = req.query.code as string
  const state = req.query.state as string || "login"

  const clientId = process.env.DISCORD_CLIENT_ID
  const clientSecret = process.env.DISCORD_CLIENT_SECRET
  const redirectUri = process.env.DISCORD_REDIRECT_URI
  const frontendUrl = process.env.FRONTEND_SITE_URL || "http://localhost:4998"

  if (!code) {
    return res.redirect(`${frontendUrl}/login?error=missing_code`)
  }

  if (!clientId || !clientSecret || !redirectUri) {
    return res.redirect(`${frontendUrl}/login?error=discord_not_configured`)
  }

  try {
    // 1. Exchange code for access token
    const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code: code,
        redirect_uri: redirectUri,
      }).toString(),
    })

    if (!tokenResponse.ok) {
      const errData = await tokenResponse.json()
      console.error("[discord-oauth] Token exchange failed:", errData)
      return res.redirect(`${frontendUrl}/login?error=token_exchange_failed`)
    }

    const tokenData = await tokenResponse.json() as { access_token: string }
    const accessToken = tokenData.access_token

    // 2. Fetch user profile from Discord
    const userResponse = await fetch("https://discord.com/api/users/@me", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })

    if (!userResponse.ok) {
      console.error("[discord-oauth] Fetching profile failed")
      return res.redirect(`${frontendUrl}/login?error=profile_fetch_failed`)
    }

    const discordUser = await userResponse.json() as {
      id: string
      username: string
      email?: string
      avatar?: string
      banner?: string
    }

    if (!discordUser.email) {
      return res.redirect(`${frontendUrl}/login?error=email_required`)
    }

    // Build image URLs
    const avatarUrl = discordUser.avatar
      ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png`
      : null
    const bannerUrl = discordUser.banner
      ? `https://cdn.discordapp.com/banners/${discordUser.id}/${discordUser.banner}.png`
      : null

    let user = null

    // Check if we are linking an account (i.e. state starts with "link:")
    if (state.startsWith("link:")) {
      const linkToken = state.split("link:")[1]
      try {
        const payload = verifyToken(linkToken)
        if (payload) {
          user = await linkDiscordAccount(payload.sub, discordUser.id, avatarUrl, bannerUrl)
        }
      } catch (err) {
        console.error("[discord-oauth] Invalid link token", err)
        return res.redirect(`${frontendUrl}/login?error=invalid_link_token`)
      }
    }

    if (!user) {
      // 3. Check if user already exists by discord_id
      user = await findUserByDiscordId(discordUser.id)
    }

    if (!user) {
      // 4. Check if user exists by email (link them automatically)
      const existingUser = await findUserByEmail(discordUser.email)
      if (existingUser) {
        user = await linkDiscordAccount(existingUser.id, discordUser.id, avatarUrl, bannerUrl)
      }
    }

    if (!user) {
      // 5. Register new user
      // Check for duplicate username
      let username = discordUser.username
      let attempts = 0
      while (await isUsernameTaken(username) && attempts < 10) {
        username = `${discordUser.username}_${Math.floor(1000 + Math.random() * 9000)}`
        attempts++
      }

      user = await createUser({
        email: discordUser.email,
        username,
        discord_id: discordUser.id,
        profile_image_url: avatarUrl,
        banner_image_url: bannerUrl,
      })
    }

    // Sign token and redirect back to frontend
    const token = signToken({ sub: user.id, email: user.email, role: user.role })
    return res.redirect(`${frontendUrl}/auth/callback?token=${token}`)
  } catch (error) {
    console.error("[discord-oauth] Callback error:", error)
    return res.redirect(`${frontendUrl}/login?error=server_error`)
  }
})

authRouter.post("/maintenance-bypass", async (req: Request, res: Response) => {
  const { password } = req.body
  const expectedPassword = process.env.MAINTENANCE_PASSWORD

  if (!expectedPassword) {
    return res.status(500).json({ error: "Maintenance password is not configured on the server." })
  }

  if (password === expectedPassword) {
    // Sign a secure bypass token containing { bypass: true }
    const token = jwt.sign(
      { bypass: true },
      process.env.JWT_SECRET || "fallback_secret",
      { expiresIn: "7d" }
    )

    // Set cookie on response
    res.cookie("maintenance_bypass", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    })

    return res.json({ success: true })
  }

  return res.status(401).json({ error: "Invalid maintenance password" })
})

