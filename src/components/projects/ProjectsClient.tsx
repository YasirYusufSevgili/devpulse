"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ExternalLink,
  FolderGit2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Project, ProjectStatus } from "@/types/database";
import { ProjectModal } from "./ProjectModal";
import { cn, formatShortDate, sanitizeExternalUrl } from "@/lib/utils";

interface ProjectWithTaskCounts extends Project {
  totalTasks: number;
  completedTasks: number;
}

interface ProjectsClientProps {
  userId: string;
  initialProjects: ProjectWithTaskCounts[];
}

const STATUS_LABELS: Record<ProjectStatus, string> = {
  active: "Aktif",
  paused: "Duraklatıldı",
  completed: "Tamamlandı",
};

const STATUS_BADGE_STYLES: Record<ProjectStatus, string> = {
  active: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  paused: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  completed: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
};

export function ProjectsClient({
  userId,
  initialProjects,
}: ProjectsClientProps) {
  const router = useRouter();
  const [projects, setProjects] =
    useState<ProjectWithTaskCounts[]>(initialProjects);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProjectStatus>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesStatus =
        statusFilter === "all" || project.status === statusFilter;
      const matchesQuery =
        !query ||
        project.title.toLowerCase().includes(query) ||
        project.description.toLowerCase().includes(query) ||
        project.tech_stack.some((tag) => tag.toLowerCase().includes(query));
      return matchesStatus && matchesQuery;
    });
  }, [projects, search, statusFilter]);

  function handleSaved(saved: Project) {
    setProjects((prev) => {
      const exists = prev.find((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) =>
          p.id === saved.id
            ? {
                ...saved,
                totalTasks: p.totalTasks,
                completedTasks: p.completedTasks,
              }
            : p
        );
      }
      return [{ ...saved, totalTasks: 0, completedTasks: 0 }, ...prev];
    });
    router.refresh();
  }

  async function handleDelete(projectId: string) {
    if (!window.confirm("Bu projeyi ve tüm görevlerini silmek istiyor musunuz?")) {
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setDeletingId(projectId);
    const { error } = await supabase
      .from("projects")
      .delete()
      .eq("id", projectId)
      .eq("user_id", userId);

    setDeletingId(null);
    if (!error) {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Projeler
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Yazılım projelerini, teknoloji yığınlarını ve görev ilerlemelerini yönet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProject(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          Yeni Proje
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Proje veya teknoloji ara..."
            className="w-full rounded-xl border border-zinc-800 bg-[#18181b] py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(["all", "active", "paused", "completed"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={cn(
                "rounded-xl border px-3 py-1.5 text-xs font-medium transition",
                statusFilter === status
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                  : "border-zinc-800 bg-[#18181b] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
              )}
            >
              {status === "all" ? "Tümü" : STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {filteredProjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800 bg-[#18181b]/50 p-12 text-center">
          <FolderGit2 className="mx-auto h-10 w-10 text-zinc-600" />
          <h3 className="mt-4 text-base font-semibold text-zinc-200">
            {projects.length === 0
              ? "Henüz proje oluşturmadın"
              : "Arama kriterlerine uygun proje bulunamadı"}
          </h3>
          <p className="mt-1 text-sm text-zinc-400">
            İlk projeni ekleyip görevlerini ve çalışma oturumlarını bağlayabilirsin.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredProjects.map((project) => {
            const safeRepoUrl = sanitizeExternalUrl(project.repo_url);
            return (
              <div
                key={project.id}
                className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-[#18181b] p-5 transition hover:border-zinc-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex rounded-lg border px-2.5 py-0.5 text-[11px] font-medium",
                        STATUS_BADGE_STYLES[project.status]
                      )}
                    >
                      {STATUS_LABELS[project.status]}
                    </span>

                    <div className="flex items-center gap-1">
                      {safeRepoUrl && (
                        <a
                          href={safeRepoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                          title="GitHub Deposunu Aç"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProject(project);
                          setModalOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                        title="Düzenle"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === project.id}
                        onClick={() => handleDelete(project.id)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-red-400 disabled:opacity-40"
                        title="Sil"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <Link
                    href={`/projects/${project.id}`}
                    className="group mt-3 block"
                  >
                    <h2 className="flex items-center gap-1.5 text-lg font-semibold text-white group-hover:text-emerald-400">
                      <span className="truncate">{project.title}</span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 opacity-0 transition group-hover:opacity-100" />
                    </h2>
                  </Link>

                  <p className="mt-1.5 line-clamp-2 text-sm text-zinc-400">
                    {project.description || "Açıklama eklenmemiş."}
                  </p>

                  {project.tech_stack.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {project.tech_stack.slice(0, 5).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-zinc-800/90 px-2 py-0.5 text-[11px] font-medium text-zinc-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 space-y-2 border-t border-zinc-800/80 pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-400">
                      Görevler: {project.completedTasks}/{project.totalTasks}
                    </span>
                    <span className="font-semibold text-emerald-400">
                      %{project.progress_percent}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-indigo-500 transition-all duration-300"
                      style={{ width: `${project.progress_percent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1 text-[11px] text-zinc-500">
                    <span>Güncelleme: {formatShortDate(project.updated_at)}</span>
                    <Link
                      href={`/projects/${project.id}`}
                      className="font-medium text-indigo-400 hover:text-indigo-300"
                    >
                      Görevleri Yönet &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ProjectModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        userId={userId}
        editingProject={editingProject}
        onSaved={handleSaved}
      />
    </div>
  );
}
