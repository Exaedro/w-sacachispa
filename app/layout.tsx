import type { Metadata } from "next"
import { Geist, Geist_Mono, Outfit } from "next/font/google"
import "./globals.css"
import { Providers } from "@/components/providers"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"
import { HideOnAdmin } from "@/components/hide-on-admin"
import { ReadHistorySync } from "@/components/read-history-sync"
import { Suspense } from "react"
import { cookies } from "next/headers"
import jwt from "jsonwebtoken"
import { MaintenancePage } from "@/components/maintenance-page"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], weight: ["500", "600", "700", "800"] })

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://manga-platform.vercel.app"
const siteName = process.env.NEXT_PUBLIC_NAME || "SACACHISPA"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${siteName} — Read Manga Online`,
    template: `%s | ${siteName}`,
  },
  description:
    "Browse and read manga instantly.",
  keywords: ["manga", "read manga online", "manga reader"],
  openGraph: {
    type: "website",
    siteName: siteName,
    url: siteUrl,
    title: `${siteName} — Read Manga`,
    description: "Browse and read manga instantly.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteName} — Read Manga Online`,
    description: "Browse and read manga instantly.",
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const maintenanceMode = process.env.MAINTENANCE_MODE === "true"
  let isBypassed = false

  if (maintenanceMode) {
    const cookieStore = await cookies()
    const bypassToken = cookieStore.get("maintenance_bypass")?.value
    if (bypassToken) {
      try {
        const decoded = jwt.verify(bypassToken, process.env.JWT_SECRET || "fallback_secret")
        if (
          decoded &&
          typeof decoded === "object" &&
          "bypass" in decoded &&
          decoded.bypass === true
        ) {
          isBypassed = true
        }
      } catch (e) {
        // Token is invalid/expired
      }
    }
  }

  // If maintenance is active and not bypassed, render ONLY the maintenance page.
  if (maintenanceMode && !isBypassed) {
    return (
      <html
        lang="en"
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable} bg-[#09090b]`}
      >
        <body suppressHydrationWarning className="font-sans antialiased min-h-dvh flex flex-col bg-[#09090b]">
          <MaintenancePage />
        </body>
      </html>
    )
  }

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable} bg-background`}
    >
      <body suppressHydrationWarning className="font-sans antialiased min-h-dvh flex flex-col">
        <Providers>
          <ReadHistorySync />
          <HideOnAdmin>
            <Suspense fallback={<div className="h-16 border-b border-border bg-background/80" />}>
              <SiteHeader />
            </Suspense>
          </HideOnAdmin>
          <main className="flex-1">{children}</main>
          <HideOnAdmin>
            <SiteFooter />
          </HideOnAdmin>
        </Providers>
      </body>
    </html>
  )
}

