import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Code2,
  Flame,
  FolderGit2,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const configured = isSupabaseConfigured();

  if (configured) {
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        redirect("/dashboard");
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      <header className="border-b border-zinc-800/80 bg-[#09090b]/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Activity className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">DevPulse</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-zinc-300 transition hover:bg-zinc-900 hover:text-white"
            >
              Giriş Yap
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Hemen Başla
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
        {!configured && (
          <div className="mb-10">
            <SupabaseSetupNotice />
          </div>
        )}

        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-400">
              <Flame className="h-3.5 w-3.5" />
              Geliştiriciler için veri odaklı çalışma merkezi
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Kodlama pratiğini ve projelerini{" "}
              <span className="bg-gradient-to-r from-emerald-400 to-indigo-400 bg-clip-text text-transparent">
                somut istatistiklere
              </span>{" "}
              dönüştür.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
              DevPulse; yazılım projelerini görevlerle takip etmeni, algoritma ve sistem
              tasarımı notlarını sözdizimi vurgulu kod bloklarıyla arşivlemeni, Pomodoro/Derin
              Çalışma oturumlarıyla günlük hedefini ölçmeni sağlar.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                Ücretsiz Hesap Oluştur
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#18181b] px-6 py-3 text-sm font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800/80"
              >
                Hesabına Giriş Yap
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
            <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Activity className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold text-white">90 Günlük Isı Haritası</h3>
              <p className="mt-1.5 text-sm text-zinc-400">
                Günlük çalışma yoğunluğunu ve kesintisiz seri (streak) durumunu tek bakışta gör.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                <FolderGit2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold text-white">Proje & Görev Takibi</h3>
              <p className="mt-1.5 text-sm text-zinc-400">
                Her görev tamamlandığında projenin ilerleme yüzdesi veritabanında otomatik güncellenir.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Code2 className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold text-white">Teknik Çalışma Günlüğü</h3>
              <p className="mt-1.5 text-sm text-zinc-400">
                Markdown notlar ve sözdizimi vurgulu kod parçacıklarıyla algoritma arşivini kur.
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                <Timer className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-semibold text-white">Odak Zamanlayıcı</h3>
              <p className="mt-1.5 text-sm text-zinc-400">
                25 dk Pomodoro veya 50 dk Derin Çalışma oturumlarını seçili projeye otomatik kaydet.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-[#18181b]/70 px-6 py-4 text-xs text-zinc-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Supabase Auth + PostgreSQL Row Level Security (RLS) ile tam veri izolasyonu</span>
          </div>
          <span>Next.js App Router • TypeScript • Tailwind CSS • Recharts</span>
        </div>
      </main>
    </div>
  );
}
