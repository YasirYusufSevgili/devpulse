"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BookOpenText,
  Flame,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Pause,
  Play,
  Settings,
  Timer,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Profile } from "@/types/database";
import { useFocusTimer } from "@/components/focus/FocusTimerProvider";
import { cn, formatMinutes } from "@/lib/utils";

interface AppShellProps {
  children: React.ReactNode;
  profile: Profile | null;
  userEmail: string | null;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Kontrol Paneli", icon: LayoutDashboard },
  { href: "/projects", label: "Projeler", icon: FolderKanban },
  { href: "/logs", label: "Çalışma Günlüğü", icon: BookOpenText },
  { href: "/focus", label: "Odak Zamanlayıcı", icon: Timer },
  { href: "/settings", label: "Ayarlar", icon: Settings },
];

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function AppShell({ children, profile, userEmail }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const {
    remainingSeconds,
    isRunning,
    startTimer,
    pauseTimer,
    selectedProjectId,
    projects,
    todayMinutes,
    dailyGoalMinutes,
    statusMessage,
    clearStatusMessage,
  } = useFocusTimer();

  const selectedProject = projects.find((p) => p.id === selectedProjectId);
  const goalPercent = Math.min(
    100,
    Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100)
  );

  async function handleSignOut() {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#09090b] p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-white">
                DevPulse
              </span>
              <span className="block text-[11px] text-zinc-500">
                Developer Workspace
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-white lg:hidden"
            aria-label="Menüyü kapat"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                  active
                    ? "bg-[#18181b] text-emerald-400 ring-1 ring-zinc-800"
                    : "text-zinc-400 hover:bg-[#18181b]/70 hover:text-zinc-100"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Persistent Mini Focus Timer Widget */}
        <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Odak Sayacı
            </span>
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                isRunning ? "animate-pulse bg-emerald-400" : "bg-zinc-600"
              )}
            />
          </div>

          <div className="mt-2 flex items-center justify-between">
            <Link
              href="/focus"
              onClick={() => setMobileOpen(false)}
              className="font-mono text-2xl font-bold tracking-tight text-white hover:text-emerald-400"
            >
              {formatClock(remainingSeconds)}
            </Link>

            <button
              type="button"
              onClick={isRunning ? pauseTimer : startTimer}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl transition",
                isRunning
                  ? "bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                  : "bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25"
              )}
              title={isRunning ? "Duraklat" : "Başlat"}
            >
              {isRunning ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
            </button>
          </div>

          <p className="mt-1.5 truncate text-xs text-zinc-400">
            {selectedProject ? selectedProject.title : "Genel Odak Oturumu"}
          </p>
        </div>
      </div>

      {/* Bottom Profile & Daily Goal Card */}
      <div className="space-y-3 border-t border-zinc-800/80 pt-4">
        <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Bugünkü Hedef</span>
            <span className="font-semibold text-emerald-400">
              {goalPercent}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-indigo-500 transition-all duration-300"
              style={{ width: `${goalPercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-400">
            {formatMinutes(todayMinutes)} / {formatMinutes(dailyGoalMinutes)}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-medium text-zinc-100">
                {profile?.username ?? "Geliştirici"}
              </p>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                <Flame className="h-3 w-3" />
                {profile?.current_streak ?? 0}
              </span>
            </div>
            <p className="truncate text-[11px] text-zinc-500">
              {userEmail ?? "demo@devpulse"}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="rounded-lg p-2 text-zinc-400 transition hover:bg-zinc-900 hover:text-red-400"
            title="Çıkış Yap"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#09090b] text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-zinc-800/80 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full w-72 border-r border-zinc-800 bg-[#09090b]">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-800/80 bg-[#09090b]/90 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-zinc-800 bg-[#18181b] p-2 text-zinc-300"
            aria-label="Menüyü aç"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-white">DevPulse</span>
          <Link
            href="/focus"
            className="rounded-lg border border-zinc-800 bg-[#18181b] px-2.5 py-1.5 font-mono text-xs font-semibold text-emerald-400"
          >
            {formatClock(remainingSeconds)}
          </Link>
        </header>

        {statusMessage && (
          <div className="mx-4 mt-4 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300 lg:mx-8">
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={clearStatusMessage}
              className="rounded p-1 hover:bg-emerald-500/20"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
