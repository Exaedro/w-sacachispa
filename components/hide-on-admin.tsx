"use client"

import { usePathname } from "next/navigation"

/**
 * Hides its children when the current route starts with /admin.
 * Used to prevent the site header/footer from rendering over the admin sidebar layout.
 */
export function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  if (pathname?.startsWith("/admin")) return null
  return <>{children}</>
}
