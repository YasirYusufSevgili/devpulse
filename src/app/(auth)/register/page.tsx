"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  Target,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { FOCUS_AREA_PRESETS } from "@/types/database";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(120);
  const [focusAreas, setFocusAreas] = useState<string[]>(["Web", "Algorithms"]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  function toggleFocusArea(area: string) {
    setFocusAreas((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase ortam değişkenleri yapılandırılmamış.");
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (cleanUsername.length < 3) {
      setError("Kullanıcı adı en az 3 karakter olmalıdır.");
      return;
    }

    setLoading(true);
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: origin ? `${origin}/auth/callback` : undefined,
        data: {
          username: cleanUsername,
          daily_goal_minutes: Math.max(15, Number(dailyGoalMinutes) || 120),
          focus_areas: focusAreas,
        },
      },
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    if (data.session) {
      router.push("/dashboard");
      router.refresh();
      return;
    }

    setVerificationSent(true);
    setLoading(false);
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#09090b] px-4 py-12">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Activity className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-white">
              DevPulse
            </span>
          </Link>
          <h1 className="mt-6 text-2xl font-bold text-white">
            Geliştirici Profilini Oluştur
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            Günlük çalışma hedefini ve odak alanlarını belirleyerek başla.
          </p>
        </div>

        {!configured && <SupabaseSetupNotice compact />}

        {verificationSent ? (
          <div className="rounded-2xl border border-emerald-500/30 bg-[#18181b] p-6 text-center shadow-xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-white">
              Doğrulama Bağlantısı Gönderildi
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              <span className="font-medium text-zinc-200">{email}</span> adresine
              bir onay e-postası gönderdik. E-postadaki bağlantıya tıkladıktan sonra
              giriş yapabilirsin.
            </p>
            <Link
              href="/login"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Giriş Sayfasına Git
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-6 shadow-xl">
            <form onSubmit={handleSubmit} className="space-y-4">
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
                      placeholder="yasir_dev"
                      className="w-full rounded-xl border border-zinc-800 bg-[#09090b] py-2.5 pl-10 pr-3 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Günlük Hedef (dakika)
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
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  E-posta Adresi
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="dev@ornek.com"
                    className="w-full rounded-xl border border-zinc-800 bg-[#09090b] py-2.5 pl-10 pr-3 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Şifre (en az 6 karakter)
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-zinc-800 bg-[#09090b] py-2.5 pl-10 pr-3 text-sm text-zinc-100 placeholder-zinc-500 outline-none transition focus:border-emerald-500"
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
                        onClick={() => toggleFocusArea(area)}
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
                disabled={loading || !configured}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Hesap oluşturuluyor...
                  </>
                ) : (
                  <>
                    Kayıt Ol ve Başla
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-zinc-400">
              Zaten hesabın var mı?{" "}
              <Link
                href="/login"
                className="font-medium text-emerald-400 hover:text-emerald-300"
              >
                Giriş yap
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
