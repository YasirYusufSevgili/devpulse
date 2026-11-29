import { AlertTriangle, Database, FileCode2, KeyRound } from "lucide-react";

interface SupabaseSetupNoticeProps {
  compact?: boolean;
}

export function SupabaseSetupNotice({ compact = false }: SupabaseSetupNoticeProps) {
  return (
    <div className="rounded-2xl border border-amber-500/30 bg-[#18181b] p-6 text-zinc-200 shadow-lg">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-amber-500/15 p-2.5 text-amber-400">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-zinc-100">
            Supabase Bağlantısı Henüz Yapılandırılmadı
          </h2>
          <p className="text-sm text-zinc-400">
            Uygulamanın kimlik doğrulama ve kalıcı veritabanı özelliklerini kullanabilmesi için
            Supabase projenizi <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-emerald-400">.env.local</code>{" "}
            dosyasına bağlamanız ve şemayı çalıştırmanız gerekir.
          </p>
        </div>
      </div>

      {!compact && (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-800 bg-[#09090b] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
              <Database className="h-4 w-4" />
              <span>1. Şemayı Yükleyin</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              Supabase Dashboard &rarr; SQL Editor içinden{" "}
              <code className="text-zinc-200">supabase/schema.sql</code> dosyasını çalıştırın.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-[#09090b] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-400">
              <KeyRound className="h-4 w-4" />
              <span>2. Ortam Değişkenleri</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              <code className="text-zinc-200">.env.local.example</code> dosyasını{" "}
              <code className="text-zinc-200">.env.local</code> olarak kopyalayıp URL ve Anon Key değerlerini girin.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-[#09090b] p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
              <FileCode2 className="h-4 w-4" />
              <span>3. Yeniden Başlatın</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-zinc-400">
              <code className="text-zinc-200">npm run dev</code> ile sunucuyu yeniden başlatıp kayıt olun.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
