"use client"

import { useState, useEffect, type FormEvent } from "react"
import { Hammer, Lock, AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react"

export function MaintenancePage() {
  const [showModal, setShowModal] = useState(false)
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Listen for Ctrl+0
      if (e.ctrlKey && e.key === "0") {
        e.preventDefault()
        setShowModal((prev) => !prev)
        setError("")
        setPassword("")
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!password.trim()) return

    setLoading(true)
    setError("")

    try {
      const res = await fetch("/api/auth/maintenance-bypass", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      })

      const data = await res.json()

      if (res.ok && data.success) {
        window.location.reload()
      } else {
        setError(data.error || "Bypass verification failed")
      }
    } catch (err) {
      setError("An error occurred. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-[#09090b] text-zinc-100 font-sans antialiased selection:bg-primary/30 selection:text-white">
      {/* Premium Backdrop Glows */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[40%] left-[20%] h-[80%] w-[60%] rounded-full bg-indigo-500/10 blur-[120px] animate-pulse duration-[8000ms]" />
        <div className="absolute -bottom-[30%] right-[10%] h-[70%] w-[50%] rounded-full bg-violet-600/10 blur-[100px] animate-pulse duration-[6000ms]" />
      </div>

      {/* Main Content Card */}
      <div className="relative z-10 flex w-full max-w-md flex-col items-center px-6 text-center">
        <div className="relative mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-zinc-900/50 border border-zinc-800/80 backdrop-blur-xl shadow-inner shadow-white/5 animate-bounce duration-[2000ms]">
          <Hammer className="h-10 w-10 text-indigo-400" />
          <div className="absolute -right-1 -top-1 flex h-4 w-4 animate-ping rounded-full bg-indigo-400/70 opacity-75" />
          <div className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-indigo-500" />
        </div>

        <h1 className="font-heading text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
          Under Maintenance
        </h1>
        <p className="mt-4 text-base text-zinc-400 font-medium leading-relaxed">
          We are upgrading our engines to provide a better reading experience. We'll be back online shortly!
        </p>

        <div className="mt-8 flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/40 px-4 py-2 text-xs font-semibold text-zinc-400 backdrop-blur-md">
          <AlertCircle className="h-3.5 w-3.5 text-indigo-400" />
          Please try again later.
        </div>
      </div>

      {/* Bypass Modal Overlay */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md transition-all duration-300 p-4">
          <div className="w-full max-w-md transform rounded-3xl border border-zinc-800 bg-[#0e0e11]/90 p-8 shadow-2xl backdrop-blur-2xl transition-all scale-100 flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-indigo-400">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white leading-tight">Admin Bypass</h3>
                <p className="text-xs text-zinc-400 mt-0.5 font-medium">Enter maintenance password to enter</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter secret passcode..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-12 rounded-xl bg-zinc-900/60 border border-zinc-800 px-4 pr-12 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-all font-mono"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                </button>
              </div>

              {error && (
                <div className="text-xs font-semibold text-rose-500 bg-rose-950/20 border border-rose-500/10 rounded-xl py-2.5 px-4 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}

              <div className="flex gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false)
                    setError("")
                  }}
                  className="flex-1 h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800/80 text-sm font-semibold text-zinc-300 transition-colors border border-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !password}
                  className="flex-1 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-50 disabled:pointer-events-none text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all"
                >
                  {loading ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    "Authorize"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
