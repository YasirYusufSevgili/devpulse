import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookOpenText,
  Clock,
  Flame,
  FolderGit2,
  Plus,
  Timer,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import {
  buildCategoryDistribution,
  buildHeatmapDays,
  computeStreakFromDates,
  computeTodayMinutes,
} from "@/lib/analytics";
import { ActivityHeatmap } from "@/components/dashboard/ActivityHeatmap";
import { CategoryChart } from "@/components/dashboard/CategoryChart";
import { ActiveProjectsPreview } from "@/components/dashboard/ActiveProjectsPreview";
import { FocusSession, Profile, Project, StudyLog } from "@/types/database";
import { formatMinutes } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  if (!supabase) redirect("/login");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const windowStart = new Date();
  windowStart.setDate(windowStart.getDate() - 90);
  const windowIso = windowStart.toISOString();

  const [
    profileRes,
    projectsRes,
    recentLogsRes,
    totalLogsCountRes,
    recentSessionsRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("projects")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("study_logs")
      .select("id, category, duration_minutes, logged_at")
      .eq("user_id", user.id)
      .gte("logged_at", windowIso),
    supabase
      .from("study_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("focus_sessions")
      .select("id, duration_minutes, completed_at")
      .eq("user_id", user.id)
      .gte("completed_at", windowIso),
  ]);

  const profile = (profileRes.data as Profile | null) ?? null;
  const projects = (projectsRes.data ?? []) as Project[];
  const recentLogs = (recentLogsRes.data ?? []) as Pick<
    StudyLog,
    "id" | "category" | "duration_minutes" | "logged_at"
  >[];
  const recentSessions = (recentSessionsRes.data ?? []) as Pick<
    FocusSession,
    "id" | "duration_minutes" | "completed_at"
  >[];

  const activeProjects = projects.filter((p) => p.status === "active");
  const topActiveProjects = activeProjects.slice(0, 3);
  const dailyGoalMinutes = profile?.daily_goal_minutes ?? 120;

  const todayMinutes = computeTodayMinutes(recentLogs, recentSessions);
  const todayGoalPercent = Math.min(
    100,
    Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100)
  );

  const computedStreak = computeStreakFromDates(recentLogs, recentSessions);
  const currentStreak = Math.max(profile?.current_streak ?? 0, computedStreak);
  const totalLogsCount = totalLogsCountRes.count ?? recentLogs.length;

  const heatmapDays = buildHeatmapDays(recentLogs, recentSessions, 90);
  const categoryStats = buildCategoryDistribution(recentLogs, recentSessions);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Hoş geldin, {profile?.username ?? "Geliştirici"}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Günlük çalışma ritmin, proje ilerlemelerin ve teknik gelişim özetin.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/logs"
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#18181b] px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5 text-emerald-400" />
            Çalışma Logu Ekle
          </Link>
          <Link
            href="/focus"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            <Timer className="h-3.5 w-3.5" />
            Odak Başlat
          </Link>
        </div>
      </div>

      {/* Top 4 KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Today Minutes / Goal */}
        <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">
              Bugünkü Çalışma / Hedef
            </span>
            <div className="rounded-lg bg-emerald-500/15 p-2 text-emerald-400">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">
              {formatMinutes(todayMinutes)}
            </span>
            <span className="text-xs text-zinc-500">
              / {formatMinutes(dailyGoalMinutes)}
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-indigo-500"
              style={{ width: `${todayGoalPercent}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-zinc-400">
            Günlük hedefin %{todayGoalPercent} tamamlandı
          </p>
        </div>

        {/* Card 2: Active Projects */}
        <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">
              Aktif Projeler
            </span>
            <div className="rounded-lg bg-indigo-500/15 p-2 text-indigo-400">
              <FolderGit2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-white">
            {activeProjects.length}
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            Toplam {projects.length} proje kayıtlı
          </p>
        </div>

        {/* Card 3: Streak */}
        <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">
              Kesintisiz Seri (Streak)
            </span>
            <div className="rounded-lg bg-amber-500/15 p-2 text-amber-400">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-white">
              {currentStreak}
            </span>
            <span className="text-xs text-zinc-400">gün</span>
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            {currentStreak > 0
              ? "Harika gidiyorsun, seriyi koru!"
              : "Bugün ilk kaydını ekle ve seriyi başlat."}
          </p>
        </div>

        {/* Card 4: Total Study Logs */}
        <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-zinc-400">
              Toplam Teknik Log
            </span>
            <div className="rounded-lg bg-emerald-500/15 p-2 text-emerald-400">
              <BookOpenText className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 text-2xl font-bold text-white">
            {totalLogsCount}
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            Son 90 günde {recentSessions.length} odak oturumu
          </p>
        </div>
      </div>

      {/* Heatmap & Category Chart */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <ActivityHeatmap days={heatmapDays} />
        </div>
        <div className="xl:col-span-6">
          <CategoryChart data={categoryStats} />
        </div>
      </div>

      {/* Active Projects Preview */}
      <ActiveProjectsPreview projects={topActiveProjects} />
    </div>
  );
}
