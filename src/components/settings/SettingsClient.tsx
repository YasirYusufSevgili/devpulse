"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Save, Target, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FOCUS_AREA_PRESETS, Profile } from "@/types/database";
import { cn } from "@/lib/utils";

interface SettingsClientProps {
  profile: Profile;
  userEmail: string | null;
}

export function SettingsClient({ profile, userEmail }: SettingsClientProps) {
  const router = useRouter();
  const [username, setUsername] = useState(profile.username ?? "");
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    profile.daily_goal_minutes
  );
  const [focusAreas, setFocusAreas] = useState<string[]>(
    profile.focus_areas ?? []
  );
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleArea(area: string) {
    setFocusAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedBanner(false);

    const cleanUsername = username.trim().toLowerCase();
    if (cleanUsername.length < 3) {
      setError("Kullanıcı adı en az 3 karakter olmalıdır.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        username: cleanUsername,
        daily_goal_minutes: Math.max(15, Number(dailyGoalMinutes) || 120),
        focus_areas: focusAreas,
        onboarding_completed: true,
      })
      .eq("id", profile.id);

    setSaving(false);

    if (updateError) {
      setError(
        updateError.code === "23505"
          ? "Bu kullanıcı adı başka bir hesap tarafından kullanılıyor."
          : updateError.message
      );
      return;
    }

    setSavedBanner(true);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Profil ve Hedef Ayarları
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Günlük çalışma hedefini, kullanıcı adını ve odak alanlarını güncelle.
        </p>
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-6">
        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              E-posta
            </label>
            <input
              type="text"
              disabled
              value={userEmail ?? ""}
              className="w-full rounded-xl border border-zinc-800 bg-[#09090b]/60 px-3.5 py-2.5 text-sm text-zinc-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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
                  className="w-full rounded-xl border border-zinc-800 bg-[#09090b] py-2.5 pl-10 pr-3 text-sm text-zinc-100 outline-none focus:border-emerald-500"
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
                  className="w-full rounded-xl border border-zinc-800 bg-[#09090b] py-2.5 pl-10 pr-3 text-sm text-zinc-100 outline-none focus:border-emerald-500"
                />
              </div>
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
                        : "border-zinc-800 bg-[#09090b] text-zinc-400 hover:text-zinc-200"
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

          {savedBanner && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
              <Check className="h-4 w-4" />
              Ayarların başarıyla güncellendi.
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Kaydet
          </button>
        </form>
      </div>
    </div>
  );
}
