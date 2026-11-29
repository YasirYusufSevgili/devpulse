"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, ArrowRight, Loader2, Target, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FOCUS_AREA_PRESETS } from "@/types/database";
import { cn } from "@/lib/utils";

export default function OnboardingPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(120);
  const [focusAreas, setFocusAreas] = useState<string[]>(["Web", "Algorithms"]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadProfile() {
      const supabase = createClient();
      if (!supabase) {
        setLoading(false);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (profile) {
        if (profile.onboarding_completed) {
          router.replace("/dashboard");
          return;
        }
        setUsername(profile.username ?? "");
        setDailyGoalMinutes(profile.daily_goal_minutes ?? 120);
        if (Array.isArray(profile.focus_areas) && profile.focus_areas.length > 0) {
          setFocusAreas(profile.focus_areas);
        }
      }

      setLoading(false);
    }

    loadProfile();
  }, [router]);

  function toggleArea(area: string) {
    setFocusAreas((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const supabase = createClient();
    if (!supabase) return;

    const cleanUsername = username.trim().toLowerCase();
    if (cleanUsername.length < 3) {
      setError("Kullanıcı adı en az 3 karakter olmalıdır.");
      return;
    }

    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const { error: upsertError } = await supabase.from("profiles").upsert(
      {
        id: user.id,
        username: cleanUsername,
        daily_goal_minutes: Math.max(15, Number(dailyGoalMinutes) || 120),
        focus_areas: focusAreas,
        onboarding_completed: true,
      },
      { onConflict: "id" }
    );

    if (upsertError) {
      setError(
        upsertError.code === "23505"
          ? "Bu kullanıcı adı zaten alınmış, lütfen farklı bir ad deneyin."
          : upsertError.message
      );
      setSaving(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090b]">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#09090b] px-4 py-12">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Activity className="h-5 w-5" />
          </div>
          <h1 className="mt-5 text-2xl font-bold text-white">
            Çalışma Alanını Özelleştir
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            DevPulse istatistiklerini kişiselleştirmek için birkaç temel bilgi belirle.
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-6 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Kullanıcı Adı
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  required
                  minLength={3}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-zinc-800 bg-[#09090b] py-2.5 pl-10 pr-3 text-sm text-zinc-100 outline-none transition focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Günlük Çalışma Hedefi (dakika)
              </label>
              <div className="relative">
                <Target className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="number"
                  required
                  min={15}
                  max={720}
                  step={15}
                  value={dailyGoalMinutes}
                  onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-800 bg-[#09090b] py-2.5 pl-10 pr-3 text-sm text-zinc-100 outline-none transition focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-medium text-zinc-300">
                Odak Alanların
              </label>
              <div className="flex flex-wrap gap-2">
                {FOCUS_AREA_PRESETS.map((area) => {
                  const selected = focusAreas.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => toggleArea(area)}
                      className={cn(
                        "rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                        selected
                          ? "border-indigo-500/60 bg-indigo-500/20 text-indigo-300"
                          : "border-zinc-800 bg-[#09090b] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                      )}
                    >
                      {area}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Kaydediliyor...
                </>
              ) : (
                <>
                  Kontrol Paneline Geç
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
