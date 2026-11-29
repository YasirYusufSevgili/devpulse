"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpenText,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Timer,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  FocusSession,
  Project,
  ProjectStatus,
  StudyLog,
  Task,
  TaskPriority,
} from "@/types/database";
import { ProjectModal } from "./ProjectModal";
import {
  cn,
  formatDateTime,
  formatMinutes,
  sanitizeExternalUrl,
} from "@/lib/utils";

interface ProjectDetailClientProps {
  userId: string;
  initialProject: Project;
  initialTasks: Task[];
  studyLogs: Pick<
    StudyLog,
    "id" | "title" | "category" | "duration_minutes" | "logged_at"
  >[];
  focusSessions: Pick<
    FocusSession,
    "id" | "duration_minutes" | "completed_at"
  >[];
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Düşük",
  medium: "Orta",
  high: "Yüksek",
};

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: "border-zinc-700 bg-zinc-800/80 text-zinc-300",
  medium: "border-indigo-500/30 bg-indigo-500/15 text-indigo-300",
  high: "border-rose-500/30 bg-rose-500/15 text-rose-300",
};

const STATUS_LABELS: Record<ProjectStatus, string> = {
  active: "Aktif",
  paused: "Duraklatıldı",
  completed: "Tamamlandı",
};

function computeProgress(taskList: Task[]): number {
  if (taskList.length === 0) return 0;
  const done = taskList.filter((t) => t.is_completed).length;
  return Math.round((done * 100) / taskList.length);
}

export function ProjectDetailClient({
  userId,
  initialProject,
  initialTasks,
  studyLogs,
  focusSessions,
}: ProjectDetailClientProps) {
  const router = useRouter();
  const [project, setProject] = useState<Project>(initialProject);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");
  const [taskFilter, setTaskFilter] = useState<"all" | "pending" | "done">(
    "all"
  );
  const [addingTask, setAddingTask] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const safeRepoUrl = sanitizeExternalUrl(project.repo_url);

  const totalProjectMinutes = useMemo(() => {
    const logMins = studyLogs.reduce((acc, l) => acc + l.duration_minutes, 0);
    const focusMins = focusSessions.reduce(
      (acc, f) => acc + f.duration_minutes,
      0
    );
    return logMins + focusMins;
  }, [focusSessions, studyLogs]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (taskFilter === "pending") return !t.is_completed;
      if (taskFilter === "done") return t.is_completed;
      return true;
    });
  }, [taskFilter, tasks]);

  const completedCount = tasks.filter((t) => t.is_completed).length;

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = taskTitle.trim();
    if (!trimmed) return;

    const supabase = createClient();
    if (!supabase) return;

    setAddingTask(true);
    const { data, error: insertError } = await supabase
      .from("tasks")
      .insert({
        project_id: project.id,
        user_id: userId,
        title: trimmed,
        priority: taskPriority,
      })
      .select("*")
      .single();

    setAddingTask(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    const updatedTasks = [data as Task, ...tasks];
    setTasks(updatedTasks);
    setProject((prev) => ({
      ...prev,
      progress_percent: computeProgress(updatedTasks),
    }));
    setTaskTitle("");
    router.refresh();
  }

  async function handleToggleTask(task: Task) {
    const supabase = createClient();
    if (!supabase) return;

    const nextCompleted = !task.is_completed;
    const optimistic = tasks.map((t) =>
      t.id === task.id
        ? {
            ...t,
            is_completed: nextCompleted,
            completed_at: nextCompleted ? new Date().toISOString() : null,
          }
        : t
    );

    setTasks(optimistic);
    setProject((prev) => ({
      ...prev,
      progress_percent: computeProgress(optimistic),
    }));

    const { error: updateError } = await supabase
      .from("tasks")
      .update({ is_completed: nextCompleted })
      .eq("id", task.id)
      .eq("user_id", userId);

    if (updateError) {
      setTasks(tasks);
      setProject((prev) => ({
        ...prev,
        progress_percent: computeProgress(tasks),
      }));
      setError(updateError.message);
      return;
    }

    router.refresh();
  }

  async function handlePriorityChange(task: Task, priority: TaskPriority) {
    const supabase = createClient();
    if (!supabase) return;

    const prevTasks = tasks;
    setTasks((curr) =>
      curr.map((t) => (t.id === task.id ? { ...t, priority } : t))
    );

    const { error: updateError } = await supabase
      .from("tasks")
      .update({ priority })
      .eq("id", task.id)
      .eq("user_id", userId);

    if (updateError) {
      setTasks(prevTasks);
      setError(updateError.message);
    }
  }

  async function handleDeleteTask(taskId: string) {
    const supabase = createClient();
    if (!supabase) return;

    const prevTasks = tasks;
    const remaining = tasks.filter((t) => t.id !== taskId);
    setTasks(remaining);
    setProject((prev) => ({
      ...prev,
      progress_percent: computeProgress(remaining),
    }));

    const { error: deleteError } = await supabase
      .from("tasks")
      .delete()
      .eq("id", taskId)
      .eq("user_id", userId);

    if (deleteError) {
      setTasks(prevTasks);
      setProject((prev) => ({
        ...prev,
        progress_percent: computeProgress(prevTasks),
      }));
      setError(deleteError.message);
      return;
    }

    router.refresh();
  }

  async function handleDeleteProject() {
    if (!window.confirm("Bu projeyi tamamen silmek istediğinizden emin misiniz?")) {
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    const { error: deleteError } = await supabase
      .from("projects")
      .delete()
      .eq("id", project.id)
      .eq("user_id", userId);

    if (!deleteError) {
      router.push("/projects");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/projects"
          className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Tüm Projelere Dön
        </Link>

        <div className="flex items-center gap-2">
          {safeRepoUrl && (
            <a
              href={safeRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#18181b] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              GitHub Repo
            </a>
          )}
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-[#18181b] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-700"
          >
            <Pencil className="h-3.5 w-3.5" />
            Düzenle
          </button>
          <button
            type="button"
            onClick={handleDeleteProject}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Sil
          </button>
        </div>
      </div>

      {/* Project Overview Card */}
      <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-white">{project.title}</h1>
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
                {STATUS_LABELS[project.status]}
              </span>
            </div>
            <p className="max-w-2xl text-sm text-zinc-400">
              {project.description || "Bu proje için henüz açıklama girilmedi."}
            </p>
            {project.tech_stack.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {project.tech_stack.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:w-80">
            <div className="rounded-xl border border-zinc-800 bg-[#09090b] p-3">
              <span className="text-[11px] text-zinc-500">İlerleme</span>
              <p className="mt-1 text-xl font-bold text-emerald-400">
                %{project.progress_percent}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-[#09090b] p-3">
              <span className="text-[11px] text-zinc-500">Görevler</span>
              <p className="mt-1 text-xl font-bold text-white">
                {completedCount}/{tasks.length}
              </p>
            </div>
            <div className="col-span-2 rounded-xl border border-zinc-800 bg-[#09090b] p-3 sm:col-span-1">
              <span className="text-[11px] text-zinc-500">Toplam Süre</span>
              <p className="mt-1 text-lg font-bold text-indigo-300">
                {formatMinutes(totalProjectMinutes)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-indigo-500 transition-all duration-300"
            style={{ width: `${project.progress_percent}%` }}
          />
        </div>
      </div>

      {/* Tasks & Linked Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Tasks Column */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-white">
                Görev Yönetimi
              </h2>
              <div className="flex gap-1.5">
                {(
                  [
                    { key: "all", label: "Tümü" },
                    { key: "pending", label: "Bekleyen" },
                    { key: "done", label: "Tamamlanan" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTaskFilter(tab.key)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium transition",
                      taskFilter === tab.key
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleAddTask}
              className="mt-4 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Yeni görev başlığı ekle..."
                className="flex-1 rounded-xl border border-zinc-800 bg-[#09090b] px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
              />
              <select
                value={taskPriority}
                onChange={(e) =>
                  setTaskPriority(e.target.value as TaskPriority)
                }
                className="rounded-xl border border-zinc-800 bg-[#09090b] px-3 py-2.5 text-sm text-zinc-200 outline-none focus:border-emerald-500"
              >
                <option value="low">Düşük Öncelik</option>
                <option value="medium">Orta Öncelik</option>
                <option value="high">Yüksek Öncelik</option>
              </select>
              <button
                type="submit"
                disabled={addingTask}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {addingTask ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Ekle
              </button>
            </form>

            {error && (
              <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {error}
              </div>
            )}

            <div className="mt-4 space-y-2">
              {filteredTasks.length === 0 ? (
                <p className="rounded-xl border border-dashed border-zinc-800 py-8 text-center text-sm text-zinc-500">
                  Bu görünümde görev bulunmuyor.
                </p>
              ) : (
                filteredTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-[#09090b] px-3.5 py-3 transition hover:border-zinc-700"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {task.is_completed ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-zinc-500 hover:text-emerald-400" />
                      )}
                      <span
                        className={cn(
                          "truncate text-sm",
                          task.is_completed
                            ? "text-zinc-500 line-through"
                            : "text-zinc-100"
                        )}
                      >
                        {task.title}
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-2">
                      <select
                        value={task.priority}
                        onChange={(e) =>
                          handlePriorityChange(
                            task,
                            e.target.value as TaskPriority
                          )
                        }
                        aria-label="Görev önceliği"
                        className={cn(
                          "rounded-lg border px-2 py-1 text-[11px] font-medium outline-none",
                          PRIORITY_STYLES[task.priority]
                        )}
                      >
                        {(["low", "medium", "high"] as const).map((p) => (
                          <option
                            key={p}
                            value={p}
                            className="bg-[#18181b] text-zinc-100"
                          >
                            {PRIORITY_LABELS[p]}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handleDeleteTask(task.id)}
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
                        title="Görevi sil"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Related Logs & Focus Sessions */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookOpenText className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">
                  Bağlı Çalışma Günlükleri
                </h2>
              </div>
              <Link
                href="/logs"
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300"
              >
                Yeni Log &rarr;
              </Link>
            </div>

            <div className="mt-4 space-y-2.5">
              {studyLogs.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Bu projeye bağlı çalışma logu henüz yok.
                </p>
              ) : (
                studyLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-zinc-800 bg-[#09090b] p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {log.title}
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-emerald-400">
                        {log.duration_minutes} dk
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
                      <span>{log.category}</span>
                      <span>{formatDateTime(log.logged_at)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 text-indigo-400" />
                <h2 className="text-sm font-semibold text-white">
                  Bağlı Odak Oturumları
                </h2>
              </div>
              <Link
                href="/focus"
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Sayaca Git &rarr;
              </Link>
            </div>

            <div className="mt-4 space-y-2">
              {focusSessions.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Bu proje için kaydedilmiş odak oturumu yok.
                </p>
              ) : (
                focusSessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#09090b] px-3 py-2.5 text-xs"
                  >
                    <span className="text-zinc-300">
                      {formatDateTime(session.completed_at)}
                    </span>
                    <span className="font-semibold text-indigo-300">
                      +{session.duration_minutes} dk
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <ProjectModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        userId={userId}
        editingProject={project}
        onSaved={(updated) => {
          setProject(updated);
          router.refresh();
        }}
      />
    </div>
  );
}
