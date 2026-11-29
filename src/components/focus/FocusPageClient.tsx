"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  FolderKanban,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FocusSession } from "@/types/database";
import { TimerMode, useFocusTimer } from "./FocusTimerProvider";
import { cn, formatDateTime, formatMinutes, toLocalDateKey } from "@/lib/utils";

interface FocusPageClientProps {
  userId: string;
  initialSessions: FocusSession[];
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function FocusPageClient({
  userId,
  initialSessions,
}: FocusPageClientProps) {
  const router = useRouter();
  const [sessions, setSessions] = useState<FocusSession[]>(initialSessions);

  const {
    mode,
    customMinutes,
    durationSeconds,
    remainingSeconds,
    isRunning,
    selectedProjectId,
    projects,
    todayMinutes,
    dailyGoalMinutes,
    savingSession,
    setMode,
    setCustomMinutes,
    setSelectedProjectId,
    startTimer,
    pauseTimer,
    resetTimer,
    completeEarlyAndSave,
    adjustTodayMinutes,
  } = useFocusTimer();

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) map.set(p.id, p.title);
    return map;
  }, [projects]);

  const progressRatio =
    durationSeconds > 0
      ? Math.max(0, Math.min(1, (durationSeconds - remainingSeconds) / durationSeconds))
      : 0;

  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const goalPercent = Math.min(
    100,
    Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100)
  );

  const elapsedMinutes = Math.floor((durationSeconds - remainingSeconds) / 60);

  async function handleDeleteSession(session: FocusSession) {
    const supabase = createClient();
    if (!supabase) return;

    const { error } = await supabase
      .from("focus_sessions")
      .delete()
      .eq("id", session.id)
      .eq("user_id", userId);

    if (!error) {
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      if (toLocalDateKey(session.completed_at) === toLocalDateKey(new Date())) {
        adjustTodayMinutes(-session.duration_minutes);
      }
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Odak Zamanlayıcı
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Pomodoro veya derin çalışma oturumları başlat; tamamlandığında günlük hedefine otomatik eklensin.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Timer Panel */}
        <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-6 lg:col-span-7">
          {/* Mode Selector */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(
              [
                { id: "pomodoro", label: "Pomodoro (25 dk)" },
                { id: "deep", label: "Derin Çalışma (50 dk)" },
                { id: "custom", label: "Özel Süre" },
              ] as { id: TimerMode; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={isRunning}
                onClick={() => setMode(item.id)}
                className={cn(
                  "rounded-xl border px-4 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
                  mode === item.id
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                    : "border-zinc-800 bg-[#09090b] text-zinc-400 hover:text-zinc-200"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {mode === "custom" && (
            <div className="mt-4 flex items-center justify-center gap-2">
              <label className="text-xs text-zinc-400">Süre (dakika):</label>
              <input
                type="number"
                min={1}
                max={180}
                disabled={isRunning}
                value={customMinutes}
                onChange={(e) => setCustomMinutes(Number(e.target.value))}
                className="w-24 rounded-xl border border-zinc-800 bg-[#09090b] px-3 py-1.5 text-center text-sm font-semibold text-zinc-100 outline-none focus:border-emerald-500 disabled:opacity-50"
              />
            </div>
          )}

          {/* Circular Timer Display */}
          <div className="my-8 flex flex-col items-center justify-center">
            <div className="relative flex h-60 w-60 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 240 240">
                <circle
                  cx="120"
                  cy="120"
                  r={radius}
                  fill="none"
                  stroke="#27272a"
                  strokeWidth="10"
                />
                <circle
                  cx="120"
                  cy="120"
                  r={radius}
                  fill="none"
                  stroke="url(#devpulseTimerGradient)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500"
                />
                <defs>
                  <linearGradient
                    id="devpulseTimerGradient"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#6366f1" />
                  </linearGradient>
                </defs>
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-5xl font-bold tracking-tight text-white">
                  {formatClock(remainingSeconds)}
                </span>
                <span className="mt-2 text-xs text-zinc-400">
                  {isRunning ? "Odaklanılıyor..." : "Hazır"}
                </span>
              </div>
            </div>
          </div>

          {/* Project Selector */}
          <div className="mx-auto max-w-sm">
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-300">
              <FolderKanban className="h-3.5 w-3.5 text-indigo-400" />
              Çalışılacak Proje (opsiyonel)
            </label>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
            >
              <option value="">Genel Odak (Proje bağımsız)</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          {/* Controls */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={isRunning ? pauseTimer : startTimer}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold transition",
                isRunning
                  ? "bg-amber-500 text-zinc-950 hover:bg-amber-400"
                  : "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
              )}
            >
              {isRunning ? (
                <>
                  <Pause className="h-4 w-4" />
                  Duraklat
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Başlat
                </>
              )}
            </button>

            <button
              type="button"
              onClick={resetTimer}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#09090b] px-4 py-3 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
            >
              <RotateCcw className="h-4 w-4" />
              Sıfırla
            </button>

            {elapsedMinutes >= 1 && (
              <button
                type="button"
                disabled={savingSession}
                onClick={completeEarlyAndSave}
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-3 text-sm font-medium text-indigo-300 hover:bg-indigo-500/25 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                Bitir ve Kaydet ({elapsedMinutes} dk)
              </button>
            )}
          </div>
        </div>

        {/* Daily Goal & Recent Sessions */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Bugünkü Hedef İlerlemesi
              </h2>
              <span className="text-sm font-bold text-emerald-400">
                %{goalPercent}
              </span>
            </div>

            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-indigo-500 transition-all duration-300"
                style={{ width: `${goalPercent}%` }}
              />
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-zinc-400">
              <span>Tamamlanan: {formatMinutes(todayMinutes)}</span>
              <span>Hedef: {formatMinutes(dailyGoalMinutes)}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-white">
                Son Odak Oturumları
              </h2>
            </div>

            <div className="mt-4 space-y-2.5">
              {sessions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-zinc-800 py-8 text-center text-xs text-zinc-500">
                  Henüz kaydedilmiş odak oturumu bulunmuyor.
                </p>
              ) : (
                sessions.map((session) => {
                  const projectTitle = session.project_id
                    ? projectMap.get(session.project_id)
                    : null;
                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#09090b] px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-zinc-100">
                          {projectTitle ?? "Genel Odak Oturumu"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {formatDateTime(session.completed_at)}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-400">
                          +{session.duration_minutes} dk
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteSession(session)}
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                          title="Oturumu sil"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
