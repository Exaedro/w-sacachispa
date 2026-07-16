import { sql } from "../db"

export interface DashboardStats {
  totalSeries: number
  totalChapters: number
  totalUsers: number
  totalViews: number
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const [seriesRows, chapterRows, userRows, viewRows] = await Promise.all([
    sql<{ count: number }[]>`select count(*)::int as count from series`,
    sql<{ count: number }[]>`select count(*)::int as count from chapters`,
    sql<{ count: number }[]>`select count(*)::int as count from users`,
    sql<{ sum: number }[]>`select coalesce(sum(view_count), 0)::int as sum from series`,
  ])

  return {
    totalSeries: seriesRows[0]?.count ?? 0,
    totalChapters: chapterRows[0]?.count ?? 0,
    totalUsers: userRows[0]?.count ?? 0,
    totalViews: viewRows[0]?.sum ?? 0,
  }
}
