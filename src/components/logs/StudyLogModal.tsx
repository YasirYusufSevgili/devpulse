"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CODE_LANGUAGES,
  Project,
  STUDY_CATEGORIES,
  StudyCategory,
  StudyLog,
} from "@/types/database";
import { cn } from "@/lib/utils";

interface StudyLogModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  projects: Pick<Project, "id" | "title">[];
  editingLog?: StudyLog | null;
  onSaved: (log: StudyLog, previousDuration?: number) => void;
}

export function StudyLogModal({
  open,
  onClose,
  userId,
  projects,
  editingLog,
  onSaved,
}: StudyLogModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<StudyCategory>("Algorithm");
  const [projectId, setProjectId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [notesMarkdown, setNotesMarkdown] = useState("");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [codeLanguage, setCodeLanguage] = useState("typescript");
  const [notesTab, setNotesTab] = useState<"write" | "preview">("write");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingLog) {
      setTitle(editingLog.title);
      setCategory(editingLog.category);
      setProjectId(editingLog.project_id ?? "");
      setDurationMinutes(editingLog.duration_minutes);
      setNotesMarkdown(editingLog.notes_markdown ?? "");
      setCodeSnippet(editingLog.code_snippet ?? "");
      setCodeLanguage(editingLog.code_language || "typescript");
    } else {
      setTitle("");
      setCategory("Algorithm");
      setProjectId("");
      setDurationMinutes(45);
      setNotesMarkdown("");
      setCodeSnippet("");
      setCodeLanguage("typescript");
    }
    setNotesTab("write");
    setError(null);
  }, [editingLog, open]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Kayıt başlığı zorunludur.");
      return;
    }

    const duration = Math.max(1, Math.round(Number(durationMinutes) || 0));
    if (duration <= 0) {
      setError("Süre en az 1 dakika olmalıdır.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    if (editingLog) {
      const { data, error: updateError } = await supabase
        .from("study_logs")
        .update({
          title: trimmedTitle,
          category,
          project_id: projectId || null,
          duration_minutes: duration,
          notes_markdown: notesMarkdown,
          code_snippet: codeSnippet,
          code_language: codeLanguage,
        })
        .eq("id", editingLog.id)
        .eq("user_id", userId)
        .select("*")
        .single();

      setSaving(false);
      if (updateError) {
        setError(updateError.message);
        return;
      }
      onSaved(data as StudyLog, editingLog.duration_minutes);
    } else {
      const { data, error: insertError } = await supabase
        .from("study_logs")
        .insert({
          user_id: userId,
          title: trimmedTitle,
          category,
          project_id: projectId || null,
          duration_minutes: duration,
          notes_markdown: notesMarkdown,
          code_snippet: codeSnippet,
          code_language: codeLanguage,
        })
        .select("*")
        .single();

      setSaving(false);
      if (insertError) {
        setError(insertError.message);
        return;
      }
      onSaved(data as StudyLog);
    }

    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <div className="my-8 w-full max-w-2xl rounded-2xl border border-zinc-800 bg-[#18181b] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <h2 className="text-lg font-semibold text-white">
            {editingLog ? "Çalışma Kaydını Düzenle" : "Yeni Çalışma Kaydı"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Başlık *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="örn: Dijkstra En Kısa Yol Algoritması veya JWT Refresh Flow"
              className="w-full rounded-xl border border-zinc-800 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StudyCategory)}
                className="w-full rounded-xl border border-zinc-800 bg-[#09090b] px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              >
                {STUDY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                İlişkili Proje (opsiyonel)
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-[#09090b] px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              >
                <option value="">Proje seçilmedi</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Harcanan Süre (dk) *
              </label>
              <input
                type="number"
                required
                min={1}
                max={720}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-zinc-800 bg-[#09090b] px-3 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Markdown Notes with Write/Preview */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-300">
                Notlar (Markdown destekli)
              </label>
              <div className="flex rounded-lg border border-zinc-800 bg-[#09090b] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setNotesTab("write")}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-medium transition",
                    notesTab === "write"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  Yaz
                </button>
                <button
                  type="button"
                  onClick={() => setNotesTab("preview")}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-medium transition",
                    notesTab === "preview"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  )}
                >
                  Önizleme
                </button>
              </div>
            </div>

            {notesTab === "write" ? (
              <textarea
                rows={4}
                value={notesMarkdown}
                onChange={(e) => setNotesMarkdown(e.target.value)}
                placeholder="## Öğrendiklerim&#10;- Zaman karmaşıklığı: O((V + E) log V)&#10;- Kenar durumları..."
                className="w-full rounded-xl border border-zinc-800 bg-[#09090b] p-3.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
              />
            ) : (
              <div className="min-h-[112px] rounded-xl border border-zinc-800 bg-[#09090b] p-3.5">
                {notesMarkdown.trim() ? (
                  <div className="devpulse-prose">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {notesMarkdown}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">Önizlenecek not yok.</p>
                )}
              </div>
            )}
          </div>

          {/* Code Snippet */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-300">
                Kod Parçacığı (opsiyonel)
              </label>
              <select
                value={codeLanguage}
                onChange={(e) => setCodeLanguage(e.target.value)}
                className="rounded-lg border border-zinc-800 bg-[#09090b] px-2.5 py-1 text-xs text-zinc-300 outline-none focus:border-emerald-500"
              >
                {CODE_LANGUAGES.map((lang) => (
                  <option key={lang.value} value={lang.value}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={5}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="function binarySearch(nums: number[], target: number) { ... }"
              className="w-full rounded-xl border border-zinc-800 bg-[#09090b] p-3.5 font-mono text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-zinc-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-800 bg-[#09090b] px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-zinc-800"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingLog ? "Kaydı Güncelle" : "Günlüğe Ekle"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
