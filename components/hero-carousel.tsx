"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useState, useCallback, useRef } from "react"
import { Star, ChevronLeft, ChevronRight } from "lucide-react"
import type { Series } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

const AUTOPLAY_MS = 6000

export function HeroCarousel({ series }: { series: Series[] }) {
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState<"left" | "right">("right")
  const [isAnimating, setIsAnimating] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const count = series.length

  const resetTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    if (count <= 1) return
    timerRef.current = setInterval(() => {
      setDirection("right")
      setIsAnimating(true)
      setIndex((i) => (i + 1) % count)
    }, AUTOPLAY_MS)
  }, [count])

  useEffect(() => {
    resetTimer()
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [resetTimer])

  const goTo = useCallback((newIndex: number, dir: "left" | "right") => {
    if (isAnimating) return
    setDirection(dir)
    setIsAnimating(true)
    setIndex(newIndex)
    resetTimer()
  }, [isAnimating, resetTimer])

  const prev = () => goTo((index - 1 + count) % count, "left")
  const next = () => goTo((index + 1) % count, "right")

  if (count === 0) return null
  const active = series[index]
  const heroImage = active.banner_image_url || active.cover_image_url

  return (
    <section className="relative overflow-hidden rounded-2xl border border-border" aria-label="Featured series">
      <div className="relative h-[360px] sm:h-[420px]">
        {/* Background image with animation */}
        <div
          key={active.id}
          className={cn(
            "absolute inset-0 transition-all duration-700 ease-out",
            isAnimating
              ? direction === "right"
                ? "animate-slide-in-right"
                : "animate-slide-in-left"
              : ""
          )}
          onAnimationEnd={() => setIsAnimating(false)}
        >
          {heroImage && (
            <Image
              src={heroImage}
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover object-center"
            />
          )}
        </div>
        
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-background/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />

        <div
          key={`content-${active.id}`}
          className={cn(
            "relative flex h-full max-w-2xl flex-col justify-end gap-3 p-6 sm:p-10",
            "animate-fade-in-up"
          )}
        >
          <Badge className="w-fit gap-1 bg-primary text-primary-foreground hover:bg-primary">Featured</Badge>
          <h1 className="font-heading text-3xl font-extrabold leading-tight text-balance sm:text-5xl">
            {active.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            {active.rating > 0 && (
              <span className="flex items-center gap-1">
                <Star className="size-4 fill-primary text-primary" />
                {active.rating.toFixed(1)}
              </span>
            )}
            <span className="capitalize">{active.type}</span>
            <span className="capitalize">{active.status}</span>
          </div>
          <p className="line-clamp-2 max-w-xl text-sm text-muted-foreground text-pretty sm:text-base">
            {active.description}
          </p>
          <div className="flex flex-wrap gap-2">
            {active.genres.slice(0, 4).map((g) => (
              <Badge key={g} variant="secondary">
                {g}
              </Badge>
            ))}
          </div>
          <div className="mt-2">
            <Button render={<Link href={`/series/${active.slug}`} />} size="lg">
              View Series
            </Button>
          </div>
        </div>

        {count > 1 && (
          <div className="absolute bottom-4 right-4 flex items-center gap-3">
            {/* Dots */}
            <div className="hidden sm:flex items-center gap-1.5">
              {series.map((_, i) => (
                <button
                  key={i}
                  onClick={() => goTo(i, i > index ? "right" : "left")}
                  className={cn(
                    "h-2 rounded-full transition-all duration-300",
                    i === index ? "w-6 bg-primary" : "w-2 bg-muted-foreground/40 hover:bg-muted-foreground/60"
                  )}
                  aria-label={`Go to slide ${i + 1}`}
                />
              ))}
            </div>
            <Button
              size="icon"
              variant="secondary"
              onClick={prev}
              aria-label="Previous featured series"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="secondary"
              onClick={next}
              aria-label="Next featured series"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}
