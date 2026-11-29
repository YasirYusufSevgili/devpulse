"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  BookOpenText,
  Clock,
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  Project,
  STUDY_CATEGORIES,
  StudyCategory,
  StudyLog,
} from "@/types/database";
import { useFocusTimer } from "@/components/focus/FocusTimerProvider";
import { CodeBlock } from "./CodeBlock";
import { StudyLogModal } from "./StudyLogModal";
import { cn, formatDateTime, toLocalDateKey } from "@/lib/utils";

interface StudyLogsClientProps {
  userId: string;
  initialLogs: StudyLog[];
  projects: Pick<Project, "id" | "title">[];
}

const CATEGORY_BADGE_STYLES: Record<StudyCategory, string> = {
  Algorithm: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  "Project Dev": "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
  "System Design": "border-sky-500/30 bg-sky-500/10 text-sky-300",
  Security: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  Other: "border-zinc-700 bg-zinc-800 text-zinc-300",
};

export function StudyLogsClient({
  userId,
  initialLogs,
  projects,
}: StudyLogsClientProps) {
  const router = useRouter();
  const { adjustTodayMinutes } = useFocusTimer();

  const [logs, setLogs] = useState<StudyLog[]>(initialLogs);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | StudyCategory>(
    "all"
  );
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<StudyLog | null>(null);

  const projectMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) map.set(p.id, p.title);
    return map;
  }, [projects]);

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return logs.filter((log) => {
      const matchesCat =
        categoryFilter === "all" || log.category === categoryFilter;
      const matchesProj =
        projectFilter === "all" || log.project_id === projectFilter;
      const matchesQuery =
        !query ||
        log.title.toLowerCase().includes(query) ||
        log.notes_markdown.toLowerCase().includes(query) ||
        log.code_snippet.toLowerCase().includes(query);
      return matchesCat && matchesProj && matchesQuery;
    });
  }, [categoryFilter, logs, projectFilter, search]);

  function handleSaved(saved: StudyLog, previousDuration?: number) {
    const todayKey = toLocalDateKey(new Date());
    const isToday = toLocalDateKey(saved.logged_at) === todayKey;

    setLogs((prev) => {
      const exists = prev.some((l) => l.id === saved.id);
      if (exists) {
        return prev.map((l) => (l.id === saved.id ? saved : l));
      }
      return [saved, ...prev];
    });

    if (isToday) {
      if (typeof previousDuration === "number") {
        adjustTodayMinutes(saved.duration_minutes - previousDuration);
      } else {
        adjustTodayMinutes(saved.duration_minutes);
      }
    }

    router.refresh();
  }

  async function handleDelete(log: StudyLog) {
    if (!window.confirm("Bu çalışma kaydını silmek istiyor musunuz?")) return;
    const supabase = createClient();
    if (!supabase) return;

    const { error } = await supabase
      .from("study_logs")
      .delete()
      .eq("id", log.id)
      .eq("user_id", userId);

    if (!error) {
      setLogs((prev) => prev.filter((l) => l.id !== log.id));
      if (toLocalDateKey(log.logged_at) === toLocalDateKey(new Date())) {
        adjustTodayMinutes(-log.duration_minutes);
      }
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Teknik Çalışma ve Algoritma Günlüğü
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Algoritma pratiklerini, sistem tasarımı notlarını ve kod parçacıklarını arşivle.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingLog(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          Yeni Kayıt Ekle
        </button>
      </div>

      {/* Search & Filters */}
      <div className="space-y-3 rounded-2xl border border-zinc-800 bg-[#18181b] p-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Başlık, Markdown not veya kod içinde anlık ara..."
              className="w-full rounded-xl border border-zinc-800 bg-[#09090b] py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-xl border border-zinc-800 bg-[#09090b] px-3 py-2 text-sm text-zinc-200 outline-none focus:border-emerald-500 md:w-56"
          >
            <option value="all">Tüm Projeler</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium transition",
              categoryFilter === "all"
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                : "border-zinc-800 bg-[#09090b] text-zinc-400 hover:text-zinc-200"
            )}
          >
            Tümü ({logs.length})
          </button>

          {STUDY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                categoryFilter === cat
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                  : "border-zinc-800 bg-[#09090b] text-zinc-400 hover:text-zinc-200"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Logs Feed */}
      {filteredLogs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#18181b]/50 p-12 text-center">
          <BookOpenText className="mx-auto h-10 w-10 text-zinc-600" />
          <h3 className="mt-4 text-base font-semibold text-zinc-200">
            {logs.length === 0
              ? "Henüz çalışma kaydı eklenmemiş"
              : "Filtrelerle eşleşen kayıt bulunamadı"}
          </h3>
          <p className="mt-1 text-sm text-zinc-400">
            Çözdüğün algoritmaları veya teknik notlarını kaydederek bilgi tabanını oluştur.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredLogs.map((log) => {
            const linkedProjectTitle = log.project_id
              ? projectMap.get(log.project_id)
              : null;

            return (
              <article
                key={log.id}
                className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5 transition hover:border-zinc-700"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded-lg border px-2.5 py-0.5 text-[11px] font-medium",
                          CATEGORY_BADGE_STYLES[log.category]
                        )}
                      >
                        {log.category}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-[#09090b] px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
                        <Clock className="h-3 w-3" />
                        {log.duration_minutes} dk
                      </span>
                      {linkedProjectTitle && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
                          <FolderKanban className="h-3 w-3" />
                          {linkedProjectTitle}
                        </span>
                      )}
                      <span className="text-[11px] text-zinc-500">
                        {formatDateTime(log.logged_at)}
                      </span>
                    </div>

                    <h2 className="text-lg font-semibold text-white">
                      {log.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLog(log);
                        setModalOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                      title="Düzenle"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(log)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-red-400"
                      title="Sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {log.notes_markdown.trim() && (
                  <div className="devpulse-prose mt-4 rounded-xl border border-zinc-800/80 bg-[#09090b]/70 p-4">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {log.notes_markdown}
                    </ReactMarkdown>
                  </div>
                )}

                {log.code_snippet.trim() && (
                  <div className="mt-4">
                    <CodeBlock
                      code={log.code_snippet}
                      language={log.code_language || "typescript"}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <StudyLogModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        userId={userId}
        projects={projects}
        editingLog={editingLog}
        onSaved={handleSaved}
      />
    </div>
  );
}
