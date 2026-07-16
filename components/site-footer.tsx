import Link from "next/link"

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card/40 mt-6">
      <div className="mx-auto max-w-7xl px-4 py-10">
        {/* Top row: brand left, links right */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <Link href="/" className="font-heading text-2xl font-extrabold tracking-tight hover:opacity-80 transition-opacity">
              SACACHISPA
            </Link>
            <p className="mt-1 text-xs text-muted-foreground max-w-xs">
             9 out of 10 doctors recommend reading your favorite series on sacachispa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="https://discord.gg/bfXaSDzYCT"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-[#5865F2] px-5 py-2 text-sm font-bold text-white shadow-sm transition-all hover:opacity-90 hover:scale-105"
            >
              Discord
            </a>
            <a
              href="https://www.patreon.com/cw/sacachispa_en"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-[#FF424D] px-5 py-2 text-sm font-bold text-white shadow-sm transition-all hover:opacity-90 hover:scale-105"
            >
              Patreon
            </a>
            <a
              href="https://ko-fi.com/sacachispa_en"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-[#29Abe0] px-5 py-2 text-sm font-bold text-white shadow-sm transition-all hover:opacity-90 hover:scale-105"
            >
              Ko-fi
            </a>
          </div>
        </div>

        {/* Divider */}
        <div className="my-6 h-px bg-border" />

        {/* Bottom row */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <p>No copyrighted files are stored on our servers. All rights belong to their respective owners.</p>
          <div className="flex items-center gap-4">
            <Link href="/browse" className="hover:text-foreground transition-colors">Browse</Link>
            <a href="https://discord.gg/bfXaSDzYCT" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors">Support</a>
          </div>
        </div>
      </div>
    </footer>
  )
}
