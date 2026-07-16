"use client"

import React, { useEffect, useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import { 
  Calendar, User as UserIcon, Camera, Loader2, MessageSquare, 
  MessageSquareOff, Settings, Sparkles, Check, AlertCircle,
  BookOpen, Bookmark, Heart, Flame, Zap, Clock, Award, UserPlus
} from "lucide-react"

import { useAuth } from "@/components/auth-provider"
import { api, getToken, API_BASE } from "@/lib/api-client"
import type { User, CommentActivity } from "@/lib/types"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { MarkdownRenderer } from "@/components/comments/markdown-renderer"
import { toast } from "sonner"
import { Skeleton } from "@/components/ui/skeleton"

export default function UserProfilePage() {
  const router = useRouter()
  const params = useParams()
  const usernameParam = typeof params?.username === "string" ? params.username : ""
  
  const { user: currentUser, updateUser } = useAuth()
  
  const [profileUser, setProfileUser] = useState<User | null>(null)
  const [comments, setComments] = useState<CommentActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [profileDetails, setProfileDetails] = useState<any>(null)
  const [activeTab, setActiveTab] = useState("profile")
  const [expandedLists, setExpandedLists] = useState<Record<string, boolean>>({})
  
  // Settings tab form states
  const [usernameInput, setUsernameInput] = useState("")
  const [bioInput, setBioInput] = useState("")
  const [avatarUrl, setAvatarUrl] = useState("")
  const [bannerUrl, setBannerUrl] = useState("")
  
  const [updating, setUpdating] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingBanner, setUploadingBanner] = useState(false)

  const avatarInputRef = useRef<HTMLInputElement>(null)
  const bannerInputRef = useRef<HTMLInputElement>(null)
  
  const [linkingDiscord, setLinkingDiscord] = useState(false)

  const isOwnProfile = currentUser && profileUser && currentUser.id === profileUser.id

  const fetchProfile = async () => {
    try {
      setLoading(true)
      const data = await api.getUserProfile(usernameParam)
      setProfileUser(data.user)
      setComments(data.comments)
      
      // Populate fields
      setUsernameInput(data.user.username)
      setBioInput(data.user.bio || "")
      setAvatarUrl(data.user.profile_image_url || "")
      setBannerUrl(data.user.banner_image_url || "")
      setNotFound(false)

      // Fetch dynamic details
      try {
        const details = await api.getUserProfileDetails(usernameParam)
        setProfileDetails(details)
      } catch (err) {
        console.error("[profile] Failed to load details:", err)
      }
    } catch (err: any) {
      console.error("[profile] Failed to load profile:", err)
      if (err.status === 404) {
        setNotFound(true)
      } else {
        toast.error("Error loading user profile")
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (usernameParam) {
      fetchProfile()
    }
  }, [usernameParam])

  // Handle avatar upload
  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingAvatar(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("folder", "avatars")
      const res = await api.uploadFileContent(fd)
      setAvatarUrl(res.publicUrl)

      // Auto-save to database immediately
      if (profileUser) {
        const payload = {
          profile_image_url: res.publicUrl || null,
        }
        const { user: updated } = await api.updateUserImages(payload)
        setProfileUser(updated)
        if (currentUser?.id === profileUser.id) updateUser(updated)
      }

      toast.success("Profile photo saved")
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to upload image")
    } finally {
      setUploadingAvatar(false)
    }
  }

  // Handle banner upload
  const handleBannerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploadingBanner(true)
    try {
      const fd = new FormData()
      fd.append("file", file)
      fd.append("folder", "banners")
      const res = await api.uploadFileContent(fd)
      setBannerUrl(res.publicUrl)

      // Auto-save to database immediately
      if (profileUser) {
        const payload = {
          banner_image_url: res.publicUrl || null,
        }
        const { user: updated } = await api.updateUserImages(payload)
        setProfileUser(updated)
        if (currentUser?.id === profileUser.id) updateUser(updated)
      }

      toast.success("Banner saved")
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to upload image")
    } finally {
      setUploadingBanner(false)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!profileUser) return

    const trimmedUsername = usernameInput.trim()
    if (!trimmedUsername) {
      toast.error("Username cannot be empty")
      return
    }

    if (!/^[a-zA-Z0-9_]+$/.test(trimmedUsername)) {
      toast.error("Username can only contain letters, numbers, and underscores")
      return
    }

    setUpdating(true)
    try {
      const { user: updated } = await api.updateUserProfile({
        username: trimmedUsername,
        bio: bioInput.trim() || null,
        profile_image_url: avatarUrl || null,
        banner_image_url: bannerUrl || null,
      })

      // Update local states
      setProfileUser(updated)
      updateUser(updated)
      
      toast.success("Profile updated successfully")
      
      if (updated.username.toLowerCase() !== usernameParam.toLowerCase()) {
        router.replace(`/user/${updated.username}`)
      }
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to update profile")
    } finally {
      setUpdating(false)
    }
  }

  const handleLinkDiscord = () => {
    setLinkingDiscord(true)
    const token = getToken()
    const apiBase = API_BASE || window.location.origin
    const url = token
      ? `${apiBase}/api/auth/discord?token=${token}`
      : `${apiBase}/api/auth/discord`
    window.location.href = url
  }

  const handleUnlinkDiscord = async () => {
    setLinkingDiscord(true)
    try {
      const res = await api.unlinkDiscord()
      if (res.success) {
        setProfileUser(res.user)
        updateUser(res.user)
        toast.success("Discord account unlinked successfully")
      }
    } catch (err: any) {
      console.error(err)
      toast.error(err.message || "Failed to unlink Discord account")
    } finally {
      setLinkingDiscord(false)
    }
  }

  if (process.env.NEXT_PUBLIC_ENABLE_PROFILES === "false") {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center flex flex-col items-center justify-center">
        <div className="p-4 rounded-full bg-red-500/10 text-red-400 mb-6 ring-1 ring-red-500/20">
          <AlertCircle className="size-12" />
        </div>
        <h1 className="font-heading text-2xl font-bold mb-2">Profiles Disabled</h1>
        <p className="text-muted-foreground text-sm mb-6">
          User profiles are currently disabled on this platform.
          <br></br>
          Reason: Still in development.
        </p>
        <Button render={<Link href="/" />}>
          Back to Home
        </Button>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="h-48 md:h-64 w-full rounded-2xl bg-muted/20 animate-pulse relative" />
        <div className="relative px-6 pb-6 pt-20 md:pt-6 md:pl-52 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="absolute -top-16 left-6 md:-top-20 md:left-8 h-32 w-32 md:h-40 md:w-40 rounded-2xl border-4 border-zinc-950 bg-muted/30 animate-pulse" />
          <div className="pt-2 space-y-4">
            <div className="h-6 w-48 bg-muted animate-pulse rounded" />
            <div className="h-4 w-32 bg-muted animate-pulse rounded" />
          </div>
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center flex flex-col items-center justify-center">
        <div className="p-4 rounded-full bg-red-500/10 text-red-400 mb-6 ring-1 ring-red-500/20">
          <AlertCircle className="size-12" />
        </div>
        <h1 className="font-heading text-2xl font-bold mb-2">User Not Found</h1>
        <p className="text-muted-foreground text-sm mb-6">
          The user <span className="font-mono text-foreground font-semibold">@{usernameParam}</span> does not exist.
        </p>
        <Button render={<Link href="/" />}>
          Back to Home
        </Button>
      </div>
    )
  }

  const initials = profileUser?.username.slice(0, 2).toUpperCase() || "U"
  const formattedDate = profileUser
    ? new Date(profileUser.created_at).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : ""

  const stats = profileDetails?.stats || {
    readCount: 0,
    toReadCount: 0,
    favoritesCount: 0,
    activeDays: 0,
    ageDays: 0,
    readThisWeek: 0,
    hoursRead: 0,
    favoriteGenre: "None"
  }

  // Group watchlist items by status
  const watchlist = profileDetails?.watchlist || []
  const favorites = profileDetails?.favorites || []
  
  const readingList = watchlist.filter((x: any) => x.interaction_status === "reading")
  const toReadList = watchlist.filter((x: any) => x.interaction_status === "to_read")
  const completedList = watchlist.filter((x: any) => x.interaction_status === "completed")
  const droppedList = watchlist.filter((x: any) => x.interaction_status === "dropped")

  const toggleExpand = (listId: string) => {
    setExpandedLists(prev => ({ ...prev, [listId]: !prev[listId] }))
  }

  const hasAnyItems = favorites.length > 0 || watchlist.length > 0

  const renderMangaList = (title: string, listId: string, items: any[]) => {
    if (items.length === 0) return null
    
    const isExpanded = !!expandedLists[listId]
    const displayedItems = isExpanded ? items : items.slice(0, 6)
    
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-lg font-black tracking-tight text-white uppercase italic">
            {title} ({items.length})
          </h3>
          {items.length > 6 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs font-bold text-primary hover:text-primary/85 px-3 py-1 cursor-pointer transition-colors"
              onClick={() => toggleExpand(listId)}
            >
              {isExpanded ? "SHOW LESS" : `VIEW ALL (${items.length})`}
            </Button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {displayedItems.map((series: any) => (
            <Link 
              key={series.id} 
              href={`/series/${series.slug}`}
              className="group flex flex-col bg-zinc-900/30 border border-zinc-800/40 rounded-xl overflow-hidden hover:border-zinc-700/60 transition-all"
            >
              <div className="h-40 w-full overflow-hidden bg-zinc-950 relative">
                {series.cover_image_url ? (
                  <img src={series.cover_image_url} alt={series.title} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-tr from-zinc-900 to-zinc-950" />
                )}
                {series.interaction_status && (
                  <span className="absolute bottom-2 left-2 text-[9px] font-bold bg-zinc-950/80 text-primary border border-primary/20 px-2 py-0.5 rounded-full uppercase">
                    {series.interaction_status.replace("_", " ")}
                  </span>
                )}
              </div>
              <div className="p-3">
                <h4 className="text-xs font-bold text-white line-clamp-1">{series.title}</h4>
                <p className="text-[10px] text-muted-foreground mt-0.5 capitalize">{series.type}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-8 space-y-6">
      {/* Redesigned Profile Header Container */}
      <div className="relative overflow-hidden rounded-3xl border border-border/40 bg-card shadow-2xl">
        {/* Banner with curved edges */}
        <div className="relative h-48 md:h-64 w-full bg-gradient-to-r from-zinc-900 to-zinc-950">
          {profileUser?.banner_image_url ? (
            <img
              src={profileUser.banner_image_url}
              alt={`${profileUser.username}'s banner`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-tr from-violet-900/10 via-background/0" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent" />
        </div>

        {/* Profile Info Overlay row */}
        <div className="relative px-6 pb-6 pt-20 md:pt-6 md:pl-52 flex flex-col md:flex-row md:items-end justify-between gap-6">
          {/* Avatar Hovering Left Bound */}
          <div className="absolute -top-16 left-6 md:-top-20 md:left-8 ring-4 ring-zinc-950 rounded-2xl overflow-hidden shadow-2xl">
            <Avatar className="h-32 w-32 md:h-40 md:w-40 bg-zinc-900 text-3xl font-extrabold border border-white/5 rounded-2xl">
              {profileUser?.profile_image_url ? (
                <AvatarImage src={profileUser.profile_image_url} alt={profileUser.username} className="object-cover rounded" />
              ) : (
                <AvatarFallback className="bg-gradient-to-br text-3xl from-indigo-600 via-purple-600 to-pink-600 text-white select-none rounded-2xl">
                  {initials}
                </AvatarFallback>
              )}
            </Avatar>
          </div>

          {/* User Profile Details */}
          <div className="space-y-1.5 pt-2">
            <h1 className="font-heading text-3xl md:text-4xl font-black text-white tracking-tight uppercase italic flex items-center gap-3">
              {profileUser?.username}
              {profileUser?.role === "admin" && (
                <span className="text-[10px] bg-rose-500/10 text-rose-400 border border-rose-500/20 px-2.5 py-0.5 rounded-full font-sans font-medium uppercase tracking-wider">
                  Admin
                </span>
              )}
            </h1>
            <p className="text-xs text-muted-foreground flex items-center gap-1.5 font-medium">
              <Calendar className="size-3.5 text-primary" />
              Member since {formattedDate}
            </p>
          </div>

          {/* EDIT PROFILE white button */}
          {isOwnProfile && (
            <div className="flex gap-2 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                className="gap-2 rounded-full px-6 py-5 cursor-pointer font-bold transition-all text-xs bg-white text-zinc-950 hover:bg-white/95 hover:shadow-lg shadow-white/10"
                onClick={() => {
                  setActiveTab("settings")
                }}
              >
                EDIT PROFILE
              </Button>
            </div>
          )}
        </div>

        {/* Bio row if exists */}
        {profileUser?.bio && (
          <div className="px-6 pb-6 border-t border-border/30 pt-4 bg-muted/5">
            <p className="text-sm text-foreground/80 whitespace-pre-wrap max-w-2xl leading-relaxed italic">
              "{profileUser.bio}"
            </p>
          </div>
        )}
      </div>

      {/* Main Tabs Area */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList variant="line" className="border-b border-border/30 w-full justify-start gap-2 sm:gap-4 mb-6 overflow-x-auto flex-nowrap scrollbar-none">
          <TabsTrigger value="profile" className="shrink-0 gap-2 text-sm px-4 py-2 border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-foreground hover:text-foreground/80 cursor-pointer">
            <UserIcon className="size-4" />
            Profile Card
          </TabsTrigger>
          <TabsTrigger value="activity" className="shrink-0 gap-2 text-sm px-4 py-2 border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-foreground hover:text-foreground/80 cursor-pointer">
            <MessageSquare className="size-4" />
            Recent Activity
          </TabsTrigger>
          {isOwnProfile && (
            <TabsTrigger value="settings" className="shrink-0 gap-2 text-sm px-4 py-2 border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:text-foreground hover:text-foreground/80 cursor-pointer">
              <Settings className="size-4" />
              Settings
            </TabsTrigger>
          )}
        </TabsList>

        {/* Profile Stats & Interactions Tab */}
        <TabsContent value="profile" className="outline-none space-y-6">
          
          {/* STATS 8-Card Grid (4x2 on large screens) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            
            {/* Card 1: Read */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-xl p-4 flex items-center gap-3.5 hover:border-zinc-700/60 transition-all duration-200">
              <div className="p-2.5 rounded-lg bg-teal-500/10 text-teal-400">
                <BookOpen className="size-5" />
              </div>
              <div>
                <div className="font-heading text-xl font-black italic tracking-wide text-white">{stats.readCount}</div>
                <div className="text-[9px] font-bold text-muted-foreground tracking-wider uppercase">Read</div>
              </div>
            </div>

            {/* Card 2: To Read */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-xl p-4 flex items-center gap-3.5 hover:border-zinc-700/60 transition-all duration-200">
              <div className="p-2.5 rounded-lg bg-violet-500/10 text-violet-400">
                <Bookmark className="size-5" />
              </div>
              <div>
                <div className="font-heading text-xl font-black italic tracking-wide text-white">{stats.toReadCount}</div>
                <div className="text-[9px] font-bold text-muted-foreground tracking-wider uppercase">To Read</div>
              </div>
            </div>

            {/* Card 3: Favorites */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-xl p-4 flex items-center gap-3.5 hover:border-zinc-700/60 transition-all duration-200">
              <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-400">
                <Heart className="size-5" />
              </div>
              <div>
                <div className="font-heading text-xl font-black italic tracking-wide text-white">{stats.favoritesCount}</div>
                <div className="text-[9px] font-bold text-muted-foreground tracking-wider uppercase">Favorites</div>
              </div>
            </div>

            {/* Card 4: Active Days */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-xl p-4 flex items-center gap-3.5 hover:border-zinc-700/60 transition-all duration-200">
              <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-400">
                <Flame className="size-5" />
              </div>
              <div>
                <div className="font-heading text-xl font-black italic tracking-wide text-white">{stats.activeDays}</div>
                <div className="text-[9px] font-bold text-muted-foreground tracking-wider uppercase">Active Days</div>
              </div>
            </div>

            {/* Card 5: Account Age */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-xl p-4 flex items-center gap-3.5 hover:border-zinc-700/60 transition-all duration-200">
              <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                <Calendar className="size-5" />
              </div>
              <div>
                <div className="font-heading text-xl font-black italic tracking-wide text-white">{stats.ageDays}d</div>
                <div className="text-[9px] font-bold text-muted-foreground tracking-wider uppercase">Member Age</div>
              </div>
            </div>

            {/* Card 6: This Week */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-xl p-4 flex items-center gap-3.5 hover:border-zinc-700/60 transition-all duration-200">
              <div className="p-2.5 rounded-lg bg-sky-500/10 text-sky-400">
                <Zap className="size-5" />
              </div>
              <div>
                <div className="font-heading text-xl font-black italic tracking-wide text-white">{stats.readThisWeek}</div>
                <div className="text-[9px] font-bold text-muted-foreground tracking-wider uppercase">This Week</div>
              </div>
            </div>

            {/* Card 7: Hours Read */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-xl p-4 flex items-center gap-3.5 hover:border-zinc-700/60 transition-all duration-200">
              <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-400">
                <Clock className="size-5" />
              </div>
              <div>
                <div className="font-heading text-xl font-black italic tracking-wide text-white">~{stats.hoursRead}</div>
                <div className="text-[9px] font-bold text-muted-foreground tracking-wider uppercase">Hours Read</div>
              </div>
            </div>

            {/* Card 8: Fav. Genre */}
            <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-xl p-4 flex items-center gap-3.5 hover:border-zinc-700/60 transition-all duration-200">
              <div className="p-2.5 rounded-lg bg-pink-500/10 text-pink-400">
                <Award className="size-5" />
              </div>
              <div>
                <div className="font-heading text-xl font-black italic tracking-wide text-white truncate max-w-[100px]">{stats.favoriteGenre}</div>
                <div className="text-[9px] font-bold text-muted-foreground tracking-wider uppercase">Fav. Genre</div>
              </div>
            </div>

          </div>

          {/* Grid Layout: Left Column (Favorites, Watchlist) & Right Column (Reading History Sidebar) */}
          <div className="grid gap-6 lg:grid-cols-3">
            
            <div className="lg:col-span-2 space-y-6">

              {/* My Scans — hidden for now, kept for future use */}
              {false && (
              <div className="bg-zinc-900/20 border border-zinc-800/50 p-5 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <UserPlus className="size-5 text-purple-500" />
                  <span className="font-heading text-base font-black tracking-tight text-white uppercase italic">My Scans</span>
                </div>
                <span className="text-xs font-bold text-muted-foreground uppercase flex items-center gap-1.5">
                  0 FOLLOWED
                </span>
              </div>
              )}

              {/* Tracked Series Lists */}
              {!hasAnyItems ? (
                <div className="text-center py-12 border border-dashed border-zinc-800/60 rounded-2xl bg-zinc-900/10">
                  <Bookmark className="size-8 text-muted-foreground mx-auto mb-3 opacity-50" />
                  <p className="text-xs text-muted-foreground italic">No series in lists yet.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {renderMangaList("Reading", "reading", readingList)}
                  {renderMangaList("My Favorites", "favorites", favorites)}
                  {renderMangaList("Plan to Read", "to_read", toReadList)}
                  {renderMangaList("Completed", "completed", completedList)}
                  {renderMangaList("Dropped", "dropped", droppedList)}
                </div>
              )}

            </div>

            {/* Sidebar Column: Continue Reading */}
            <div className="space-y-4">
              <div className="bg-zinc-900/30 border border-zinc-800/60 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-zinc-800/60 pb-3">
                  <BookOpen className="size-4.5 text-primary" />
                  <h3 className="font-heading text-sm font-black tracking-tight text-white uppercase italic">Continue Reading</h3>
                </div>

                {profileDetails?.readingHistory?.length === 0 ? (
                  <div className="text-center py-8 text-xs text-muted-foreground italic">
                    No reading history found.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {profileDetails?.readingHistory?.map((item: any) => (
                      <Link
                        key={item.chapter_id}
                        href={`/series/${item.series_slug}/chapter/${item.chapter_number}`}
                        className="group flex gap-3 p-2.5 rounded-lg hover:bg-zinc-800/30 transition-all"
                      >
                        <div className="h-14 w-10 shrink-0 overflow-hidden rounded bg-zinc-950">
                          {item.series_cover ? (
                            <img src={item.series_cover} alt={item.series_title} className="h-full w-full object-cover group-hover:scale-105 transition-transform" />
                          ) : (
                            <div className="h-full w-full bg-zinc-900" />
                          )}
                        </div>
                        <div className="flex flex-col justify-center min-w-0">
                          <h4 className="text-xs font-bold text-white line-clamp-1 group-hover:text-primary transition-colors">{item.series_title}</h4>
                          <p className="text-[10px] text-muted-foreground font-medium mt-0.5">Chapter {item.chapter_number}</p>
                          <span className="text-[9px] text-muted-foreground/60 mt-1 font-mono">
                            {formatDistanceToNow(new Date(item.read_at), { addSuffix: true })}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>

          </div>

        </TabsContent>

        {/* Activity Tab */}
        <TabsContent value="activity" className="space-y-4 outline-none">
          {comments.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-border rounded-2xl bg-card/30 flex flex-col items-center justify-center p-6">
              <div className="p-3 bg-muted/20 rounded-full text-muted-foreground mb-4">
                <MessageSquareOff className="size-8" />
              </div>
              <h3 className="font-heading text-lg font-bold text-foreground">No Recent Activity</h3>
              <p className="text-muted-foreground text-sm max-w-sm mt-1">
                This user has not made any comments on the platform yet.
              </p>
            </div>
          ) : (
            <div className="grid gap-4">
              {comments.map((comment) => {
                const isChapterComment = comment.target_type === "chapter"
                const linkHref = isChapterComment
                  ? `/series/${comment.series_slug}/chapter/${comment.chapter_number}`
                  : `/series/${comment.series_slug}`
                
                return (
                  <div
                    key={comment.id}
                    className="group flex flex-col gap-3 p-5 rounded-xl border border-border bg-card hover:border-border-hover hover:shadow-md transition-all duration-200"
                  >
                    <div className="flex items-center justify-between text-xs text-muted-foreground border-b border-border/30 pb-2.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-medium text-foreground">Commented on</span>
                        <Link
                          href={linkHref}
                          className="font-bold text-primary hover:underline transition-colors shrink-0"
                        >
                          {comment.series_title}
                        </Link>
                        {isChapterComment && (
                          <span className="font-medium bg-muted/50 border border-border/30 px-2 py-0.5 rounded text-[10px] uppercase font-mono">
                            Ch. {comment.chapter_number}
                          </span>
                        )}
                      </div>
                      <span className="font-medium shrink-0">
                        {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                      </span>
                    </div>

                    <div className="px-1 text-sm text-foreground/90">
                      <MarkdownRenderer content={comment.content} />
                    </div>

                    <div className="flex items-center justify-end">
                      <Link
                        href={linkHref}
                        className="text-xs font-semibold text-muted-foreground hover:text-foreground flex items-center gap-1 group/link"
                      >
                        View Discussion
                        <span className="transform transition-transform group-hover/link:translate-x-0.5 font-bold">→</span>
                      </Link>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </TabsContent>

        {/* Settings Tab */}
        {isOwnProfile && (
          <TabsContent value="settings" className="outline-none">
            <div className="p-6 rounded-2xl border border-border bg-card shadow-lg">
              <form onSubmit={handleSaveProfile} className="space-y-6">
                
                <h3 className="font-heading text-lg font-bold border-b border-border/30 pb-2 flex items-center gap-2">
                  <Sparkles className="size-4.5 text-primary" />
                  Visual Customization
                </h3>

                <div className="grid gap-6 md:grid-cols-2">
                  {/* Avatar upload card */}
                  <div className="p-4 rounded-xl border border-border bg-muted/5 flex flex-col items-center text-center space-y-4">
                    <Label className="text-sm font-semibold self-start text-muted-foreground">Profile Picture</Label>
                    
                    <div className="relative group/avatar cursor-pointer" onClick={() => avatarInputRef.current?.click()}>
                      <Avatar className="h-24 w-24 border border-border ring-2 ring-background">
                        {avatarUrl ? (
                          <AvatarImage src={avatarUrl} alt="Avatar Preview" className="object-cover" />
                        ) : (
                          <AvatarFallback className="bg-gradient-to-br from-indigo-500 to-purple-700 text-white text-xl">
                            {initials}
                          </AvatarFallback>
                        )}
                      </Avatar>
                      <div className="absolute inset-0 bg-black/60 rounded-full flex flex-col items-center justify-center text-white opacity-0 group-hover/avatar:opacity-100 transition-opacity duration-200">
                        <Camera className="size-5 mb-1" />
                        <span className="text-[10px] font-bold uppercase">Change</span>
                      </div>
                      {uploadingAvatar && (
                        <div className="absolute inset-0 bg-black/70 rounded-full flex items-center justify-center text-white">
                          <Loader2 className="size-5 animate-spin" />
                        </div>
                      )}
                    </div>
                    
                    <input
                      type="file"
                      ref={avatarInputRef}
                      onChange={handleAvatarFile}
                      accept="image/*"
                      className="hidden"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Recommended: PNG, JPG, WebP. Max size: 5MB.
                    </p>
                  </div>

                  {/* Banner upload card */}
                  <div className="p-4 rounded-xl border border-border bg-muted/5 flex flex-col items-center space-y-4">
                    <Label className="text-sm font-semibold self-start text-muted-foreground">Profile Banner</Label>
                    
                    <div
                      className="relative h-24 w-full rounded-lg border border-border overflow-hidden bg-gradient-to-r from-zinc-900 to-zinc-950 cursor-pointer group/banner"
                      onClick={() => bannerInputRef.current?.click()}
                    >
                      {bannerUrl ? (
                        <img src={bannerUrl} alt="Banner Preview" className="h-full w-full object-cover" />
                      ) : (
                        <div className="absolute inset-0 bg-gradient-to-tr from-violet-900/20 via-background/0" />
                      )}
                      <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center text-white opacity-0 group-hover/banner:opacity-100 transition-opacity duration-200">
                        <Camera className="size-5 mb-1" />
                        <span className="text-[10px] font-bold uppercase">Change Banner</span>
                      </div>
                      {uploadingBanner && (
                        <div className="absolute inset-0 bg-black/70 flex items-center justify-center text-white">
                          <Loader2 className="size-5 animate-spin" />
                        </div>
                      )}
                    </div>
                    
                    <input
                      type="file"
                      ref={bannerInputRef}
                      onChange={handleBannerFile}
                      accept="image/*"
                      className="hidden"
                    />
                    <p className="text-[11px] text-muted-foreground text-center">
                      Recommended: 1200x400. Max size: 5MB.
                    </p>
                  </div>
                </div>

                <h3 className="font-heading text-lg font-bold border-b border-border/30 pb-2 pt-4 flex items-center gap-2">
                  <UserIcon className="size-4.5 text-primary" />
                  Basic Info
                </h3>

                <div className="space-y-4">
                  <div className="grid gap-1.5">
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      placeholder="Your username..."
                      required
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Can only contain letters, numbers, and underscores (3-20 characters).
                    </p>
                  </div>

                  <div className="grid gap-1.5">
                    <div className="flex justify-between items-center">
                      <Label htmlFor="bio">Bio</Label>
                      <span className="text-[10px] text-muted-foreground">
                        {bioInput.length}/160
                      </span>
                    </div>
                    <Textarea
                      id="bio"
                      value={bioInput}
                      onChange={(e) => setBioInput(e.target.value.slice(0, 160))}
                      placeholder="Tell us about yourself..."
                      rows={3}
                      className="resize-none"
                    />
                  </div>
                </div>

                <h3 className="font-heading text-lg font-bold border-b border-border/30 pb-2 pt-4 flex items-center gap-2">
                  <svg className="h-4.5 w-4.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.873-.894.077.077 0 0 1-.008-.128c.126-.093.252-.19.372-.287a.075.075 0 0 1 .077-.011c3.92 1.793 8.18 1.793 12.061 0a.073.073 0 0 1 .078.009c.12.099.246.195.373.289a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.156-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.156 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.156-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.156 2.418z" />
                  </svg>
                  Connected Accounts
                </h3>

                <div className="p-4 rounded-xl border border-border bg-muted/5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <svg className="h-5 w-5 text-[#5865F2]" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.873-.894.077.077 0 0 1-.008-.128c.126-.093.252-.19.372-.287a.075.075 0 0 1 .077-.011c3.92 1.793 8.18 1.793 12.061 0a.073.073 0 0 1 .078.009c.12.099.246.195.373.289a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.156-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.156 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.156-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.156 2.418z" />
                    </svg>
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-white">Discord</span>
                      <span className="text-[10px] text-muted-foreground">
                        {profileUser?.discord_id ? "Account Linked" : "Not linked"}
                      </span>
                    </div>
                  </div>
                  
                  {profileUser?.discord_id ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-xs border-red-500/20 text-red-400 hover:bg-red-500/10 cursor-pointer"
                      onClick={handleUnlinkDiscord}
                      disabled={linkingDiscord}
                    >
                      Unlink
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-xs cursor-pointer"
                      onClick={handleLinkDiscord}
                      disabled={linkingDiscord}
                    >
                      Link Account
                    </Button>
                  )}
                </div>

                <div className="flex justify-end pt-4 border-t border-border/30">
                  <Button type="submit" disabled={updating || uploadingAvatar || uploadingBanner} className="gap-2 px-6 cursor-pointer">
                    {updating ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Check className="size-4" />
                        Save Changes
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
