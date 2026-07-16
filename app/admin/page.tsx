import { LayoutDashboard, BookOpen, Layers, Users, Eye } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { getDashboardStats } from "@/lib/services/stats"

export const dynamic = "force-dynamic"

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return n.toLocaleString()
}

export default async function AdminDashboardPage() {
  const stats = await getDashboardStats()

  const cards = [
    {
      title: "Total Series",
      value: formatNumber(stats.totalSeries),
      icon: BookOpen,
    },
    {
      title: "Total Chapters",
      value: formatNumber(stats.totalChapters),
      icon: Layers,
    },
    {
      title: "Total Views",
      value: formatNumber(stats.totalViews),
      icon: Eye,
    },
    {
      title: "Total Users",
      value: formatNumber(stats.totalUsers),
      icon: Users,
    },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Welcome to the SACACHISPA administration panel.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <card.icon className="size-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{card.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
             <p className="text-sm text-muted-foreground">Admin logged in successfully.</p>
             <p className="text-sm text-muted-foreground mt-2">New series "Solo Ascension" added.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
