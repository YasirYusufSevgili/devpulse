"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Project, ProjectStatus } from "@/types/database";

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  editingProject?: Project | null;
  onSaved: (project: Project) => void;
}

export function ProjectModal({
  open,
  onClose,
  userId,
  editingProject,
  onSaved,
}: ProjectModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [status, setStatus] = useState<ProjectStatus>("active");
  const [techInput, setTechInput] = useState("");
  const [techStack, setTechStack] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingProject) {
      setTitle(editingProject.title);
      setDescription(editingProject.description ?? "");
      setRepoUrl(editingProject.repo_url ?? "");
      setStatus(editingProject.status);
      setTechStack(editingProject.tech_stack ?? []);
    } else {
      setTitle("");
      setDescription("");
      setRepoUrl("");
      setStatus("active");
      setTechStack([]);
    }
    setTechInput("");
    setError(null);
  }, [editingProject, open]);

  if (!open) return null;

  function addTechTag(raw?: string) {
    const value = (raw ?? techInput).trim();
    if (!value) return;
    if (!techStack.some((t) => t.toLowerCase() === value.toLowerCase())) {
      setTechStack((prev) => [...prev, value]);
    }
    setTechInput("");
  }

  function removeTechTag(tag: string) {
    setTechStack((prev) => prev.filter((item) => item !== tag));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Proje başlığı zorunludur.");
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    const finalTechStack = [...techStack];
    if (techInput.trim()) {
      const pending = techInput.trim();
      if (!finalTechStack.some((t) => t.toLowerCase() === pending.toLowerCase())) {
        finalTechStack.push(pending);
      }
    }

    setSaving(true);
    if (editingProject) {
      const { data, error: updateError } = await supabase
        .from("projects")
        .update({
          title: trimmedTitle,
          description: description.trim(),
          tech_stack: finalTechStack,
          repo_url: repoUrl.trim() || null,
          status,
        })
        .eq("id", editingProject.id)
        .eq("user_id", userId)
        .select("*")
        .single();

      setSaving(false);
      if (updateError) {
        setError(updateError.message);
        return;
      }
      onSaved(data as Project);
    } else {
      const { data, error: insertError } = await supabase
        .from("projects")
        .insert({
          user_id: userId,
          title: trimmedTitle,
          description: description.trim(),
          tech_stack: finalTechStack,
          repo_url: repoUrl.trim() || null,
          status,
        })
        .select("*")
        .single();

      setSaving(false);
      if (insertError) {
        setError(insertError.message);
        return;
      }
      onSaved(data as Project);
    }

    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#18181b] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <h2 className="text-lg font-semibold text-white">
            {editingProject ? "Projeyi Düzenle" : "Yeni Proje Oluştur"}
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
              Proje Başlığı *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="örn: DevPulse CLI veya Dağıtık Cache Motoru"
              className="w-full rounded-xl border border-zinc-800 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Açıklama
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Projenin amacı, mimarisi ve hedefleri..."
              className="w-full rounded-xl border border-zinc-800 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                GitHub Repo Linki
              </label>
              <input
                type="url"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/kullanici/repo"
                className="w-full rounded-xl border border-zinc-800 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Durum
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full rounded-xl border border-zinc-800 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 outline-none focus:border-emerald-500"
              >
                <option value="active">Aktif</option>
                <option value="paused">Duraklatıldı</option>
                <option value="completed">Tamamlandı</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Teknoloji Etiketleri
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={techInput}
                onChange={(e) => setTechInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    addTechTag();
                  }
                }}
                placeholder="TypeScript, Next.js, PostgreSQL..."
                className="flex-1 rounded-xl border border-zinc-800 bg-[#09090b] px-3.5 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => addTechTag()}
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Ekle
              </button>
            </div>

            {techStack.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {techStack.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-300"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTechTag(tag)}
                      className="text-indigo-300/70 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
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
              {editingProject ? "Değişiklikleri Kaydet" : "Projeyi Oluştur"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
