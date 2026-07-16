"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useState, useEffect, type FormEvent } from "react"
import { BookOpen, Search, Menu, LogOut, LayoutDashboard, User as UserIcon, Bookmark } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetClose } from "@/components/ui/sheet"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/components/auth-provider"

const NAV = [
  { href: "/", label: "Home" },
  { href: "/browse", label: "Browse" },
]

export function SiteHeader() {
  const router = useRouter()
  const params = useSearchParams()
  const [query, setQuery] = useState(params.get("search") ?? "")
  const { user, loading, logout } = useAuth()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    setQuery(params.get("search") ?? "")
  }, [params])

  function onSearch(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    router.push(q ? `/browse?search=${encodeURIComponent(q)}` : "/browse")
  }

  return (
    <header suppressHydrationWarning className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2 font-heading text-lg font-extrabold tracking-tight">
          SACACHISPA
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-4">
          <form onSubmit={onSearch} className="hidden w-full max-w-xs items-center sm:flex">
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search series..."
                className="pl-9 h-9 border-border bg-background"
                aria-label="Search series"
              />
            </div>
          </form>
          {(!mounted || loading) ? (
            <div className="size-8 rounded-lg bg-muted animate-pulse hidden sm:inline-flex" />
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="secondary" size="sm" className="gap-2" />}>
                <UserIcon className="size-4" />
                <span className="hidden sm:inline">{user.username}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem render={<Link href="/library" />}>
                  <Bookmark className="mr-2 size-4" />
                  My Library
                </DropdownMenuItem>
                {process.env.NEXT_PUBLIC_ENABLE_PROFILES !== "false" && (
                  <DropdownMenuItem render={<Link href={`/user/${user.username}`} />}>
                    <UserIcon className="mr-2 size-4" />
                    My Profile
                  </DropdownMenuItem>
                )}
                {user.role === "admin" && (
                  <DropdownMenuItem render={<Link href="/admin" />}>
                    <LayoutDashboard className="mr-2 size-4" />
                    Admin Dashboard
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout}>
                  <LogOut className="mr-2 size-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button render={<Link href="/login" />} size="sm" className="hidden sm:inline-flex">
              Sign in
            </Button>
          )}

          <Sheet>
            <SheetTrigger className="md:hidden p-2 -mr-2 rounded-xl text-muted-foreground hover:bg-zinc-800/50 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-primary/50" aria-label="Open menu">
              <Menu className="size-6" />
            </SheetTrigger>
            <SheetContent side="right" className="w-80 border-l border-zinc-800/50 bg-background/95 backdrop-blur-xl p-0 flex flex-col h-full">
              <div className="p-6 border-b border-zinc-800/50 bg-zinc-900/20">
                <SheetTitle className="font-heading text-xl font-black tracking-tight flex items-center gap-2 text-white">
                  <BookOpen className="size-5 text-primary" />
                  SACACHISPA
                </SheetTitle>
              </div>
              
              <div className="px-6 py-5">
                <form onSubmit={onSearch}>
                  <div className="relative group">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" />
                    <Input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search series..."
                      className="pl-10 h-11 bg-zinc-900/50 border-zinc-800 focus:bg-zinc-900 focus:border-primary/50 rounded-xl"
                    />
                  </div>
                </form>
              </div>

              <div className="flex-1 overflow-y-auto px-4 pb-6">
                <nav className="flex flex-col gap-1.5">
                  <div className="px-3 pb-2 pt-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Navigation
                  </div>
                  {NAV.map((item) => (
                    <SheetClose key={item.label} nativeButton={false} render={<Link href={item.href} />}>
                      <div className="flex items-center rounded-xl px-4 py-3 text-sm font-medium text-zinc-300 hover:bg-zinc-800/60 hover:text-white transition-all">
                        {item.label}
                      </div>
                    </SheetClose>
                  ))}

                  <div className="px-3 pb-2 pt-6 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Account
                  </div>
                  {!user ? (
                    <SheetClose nativeButton={false} render={<Link href="/login" />}>
                      <div className="flex items-center rounded-xl px-4 py-3 text-sm font-bold text-primary hover:bg-primary/10 transition-all">
                        Sign In
                      </div>
                    </SheetClose>
                  ) : (
                    <>
                      <SheetClose nativeButton={false} render={<Link href="/library" />}>
                        <div className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-zinc-300 hover:bg-zinc-800/60 hover:text-white transition-all">
                          <Bookmark className="size-4.5 opacity-70" />
                          My Library
                        </div>
                      </SheetClose>
                      {process.env.NEXT_PUBLIC_ENABLE_PROFILES !== "false" && (
                        <SheetClose nativeButton={false} render={<Link href={`/user/${user.username}`} />}>
                          <div className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-zinc-300 hover:bg-zinc-800/60 hover:text-white transition-all">
                            <UserIcon className="size-4.5 opacity-70" />
                            My Profile
                          </div>
                        </SheetClose>
                      )}
                      {user.role === "admin" && (
                        <SheetClose nativeButton={false} render={<Link href="/admin" />}>
                          <div className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-indigo-400 hover:bg-indigo-500/10 hover:text-indigo-300 transition-all">
                            <LayoutDashboard className="size-4.5 opacity-70" />
                            Admin Dashboard
                          </div>
                        </SheetClose>
                      )}
                      <SheetClose render={<button onClick={logout} className="w-full" />}>
                        <div className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all text-left">
                          <LogOut className="size-4.5 opacity-70" />
                          Log Out
                        </div>
                      </SheetClose>
                    </>
                  )}
                </nav>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
