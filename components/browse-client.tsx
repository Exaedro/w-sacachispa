"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useState, useEffect, type FormEvent } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Search, X, SlidersHorizontal, ChevronDown } from "lucide-react"
import { api } from "@/lib/api-client"
import type { Paginated, Series } from "@/lib/types"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { SeriesGrid, SeriesGridSkeleton } from "@/components/series-grid"

const TYPES = [
  { value: "", label: "All Types" },
  { value: "manga", label: "Manga" },
  { value: "manhwa", label: "Manhwa" },
  { value: "manhua", label: "Manhua" },
  { value: "webtoon", label: "Webtoon" },
]

const STATUSES = [
  { value: "", label: "All Status" },
  { value: "ongoing", label: "Ongoing" },
  { value: "completed", label: "Completed" },
  { value: "hiatus", label: "Hiatus" },
  { value: "cancelled", label: "Cancelled" },
]

const SORTS = [
  { value: "", label: "Latest" },
  { value: "popular", label: "Most Popular" },
  { value: "rating", label: "Top Rated" },
  { value: "title", label: "Title A-Z" },
  { value: "oldest", label: "Oldest" },
]

function FilterSelect({ value, onChange, options, label }: {
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
  label: string
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none bg-zinc-900/80 border border-zinc-800 text-sm rounded-lg pl-3 pr-8 py-2 text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 focus:border-primary/50 cursor-pointer transition-colors hover:border-zinc-700 w-full"
        aria-label={label}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
    </div>
  )
}

export function BrowseClient() {
  const router = useRouter()
  const params = useSearchParams()
  const [searchInput, setSearchInput] = useState(params.get("search") ?? "")
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    setSearchInput(params.get("search") ?? "")
  }, [params])

  const page = Number(params.get("page") ?? "1")
  const search = params.get("search") ?? ""
  const type = params.get("type") ?? ""
  const status = params.get("status") ?? ""
  const genre = params.get("genre") ?? ""
  const sort = params.get("sort") ?? ""

  const hasActiveFilters = !!(type || status || genre || sort)

  // Auto-show filters if any are active from URL
  useEffect(() => {
    if (hasActiveFilters) setShowFilters(true)
  }, [])

  // Fetch genres for the genre filter
  const { data: genresData } = useQuery({
    queryKey: ["genres"],
    queryFn: () => api.listGenres(),
    staleTime: 5 * 60 * 1000,
  })

  const setParam = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(params.toString())
      for (const [k, v] of Object.entries(updates)) {
        if (v === null || v === "") next.delete(k)
        else next.set(k, v)
      }
      if (!("page" in updates)) next.set("page", "1")
      router.push(`/browse?${next.toString()}`)
    },
    [params, router],
  )

  const queryString = (() => {
    const q = new URLSearchParams()
    q.set("page", String(page))
    q.set("pageSize", "24")
    if (search) q.set("search", search)
    if (type) q.set("type", type)
    if (status) q.set("status", status)
    if (genre) q.set("genre", genre)
    if (sort) q.set("sort", sort)
    return q.toString()
  })()

  const { data, isLoading, isError } = useQuery<Paginated<Series>>({
    queryKey: ["series", queryString],
    queryFn: () => api.listSeries(queryString),
    placeholderData: keepPreviousData,
  })

  function onSearch(e: FormEvent) {
    e.preventDefault()
    setParam({ search: searchInput.trim() || null })
  }

  function clearAllFilters() {
    setParam({ type: null, status: null, genre: null, sort: null, search: null })
    setSearchInput("")
  }

  const totalPages = data?.totalPages ?? 1

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-extrabold sm:text-3xl">
          {search ? `Results for "${search}"` : "Browse Series"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {data ? `${data.total} series found` : "Discover your next read"}
        </p>
      </div>

      {/* Search + Filter Toggle */}
      <div className="flex gap-2">
        <form onSubmit={onSearch} className="flex gap-2 flex-1">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => {
                const val = e.target.value
                setSearchInput(val)
                if (!val.trim()) {
                  setParam({ search: null })
                }
              }}
              placeholder="Search by title, author or artist..."
              className="pl-9"
            />
          </div>
          <Button type="submit">Search</Button>
        </form>
        <Button
          variant={showFilters ? "default" : "outline"}
          size="icon"
          className="shrink-0 cursor-pointer"
          onClick={() => setShowFilters(!showFilters)}
          aria-label="Toggle filters"
        >
          <SlidersHorizontal className="size-4" />
        </Button>
      </div>

      {/* Filter Bar */}
      {showFilters && (
        <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-xl p-4 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Filters</span>
            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="text-xs text-primary hover:text-primary/80 font-medium cursor-pointer flex items-center gap-1 transition-colors"
              >
                <X className="size-3" />
                Clear All
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <FilterSelect
              value={type}
              onChange={(v) => setParam({ type: v || null })}
              options={TYPES}
              label="Type"
            />
            <FilterSelect
              value={status}
              onChange={(v) => setParam({ status: v || null })}
              options={STATUSES}
              label="Status"
            />
            <FilterSelect
              value={sort}
              onChange={(v) => setParam({ sort: v || null })}
              options={SORTS}
              label="Sort by"
            />
            <FilterSelect
              value={genre}
              onChange={(v) => setParam({ genre: v || null })}
              options={[
                { value: "", label: "All Genres" },
                ...(genresData?.genres?.map((g) => ({ value: g, label: g })) ?? []),
              ]}
              label="Genre"
            />
          </div>

          {/* Active filter pills */}
          {hasActiveFilters && (
            <div className="flex flex-wrap gap-2 pt-1">
              {type && (
                <Badge variant="secondary" className="gap-1.5 pr-1.5 capitalize cursor-pointer" onClick={() => setParam({ type: null })}>
                  {type}
                  <X className="size-3" />
                </Badge>
              )}
              {status && (
                <Badge variant="secondary" className="gap-1.5 pr-1.5 capitalize cursor-pointer" onClick={() => setParam({ status: null })}>
                  {status}
                  <X className="size-3" />
                </Badge>
              )}
              {genre && (
                <Badge variant="secondary" className="gap-1.5 pr-1.5 cursor-pointer" onClick={() => setParam({ genre: null })}>
                  {genre}
                  <X className="size-3" />
                </Badge>
              )}
              {sort && (
                <Badge variant="secondary" className="gap-1.5 pr-1.5 cursor-pointer" onClick={() => setParam({ sort: null })}>
                  {SORTS.find((s) => s.value === sort)?.label ?? sort}
                  <X className="size-3" />
                </Badge>
              )}
            </div>
          )}
        </div>
      )}

      {isLoading && <SeriesGridSkeleton count={18} />}
      {isError && <p className="text-sm text-destructive">Failed to load series. Please try again.</p>}
      {data && data.items.length === 0 && (
        <div className="rounded-lg border border-dashed border-border py-16 text-center text-muted-foreground">
          No series match your filters.
        </div>
      )}
      {data && data.items.length > 0 && <SeriesGrid series={data.items} />}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => setParam({ page: String(page - 1) })}
          >
            Previous
          </Button>
          <span className="px-2 text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => setParam({ page: String(page + 1) })}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  )
}
