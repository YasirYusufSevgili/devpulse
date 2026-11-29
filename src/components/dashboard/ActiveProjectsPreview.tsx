import Link from "next/link";
import { ArrowRight, ExternalLink, FolderKanban } from "lucide-react";
import { Project } from "@/types/database";
import { formatShortDate, sanitizeExternalUrl } from "@/lib/utils";

interface ActiveProjectsPreviewProps {
  projects: Project[];
}

export function ActiveProjectsPreview({ projects }: ActiveProjectsPreviewProps) {
  return (
    <div className="rounded-2xl border border-zinc-800 bg-[#18181b] p-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-white">
            Aktif Projeler Önizlemesi
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Son güncellenen 3 aktif projen ve tamamlanma oranları
          </p>
        </div>

        <Link
          href="/projects"
          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
        >
          Tümünü Gör
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {projects.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-zinc-800 bg-[#09090b]/50 p-8 text-center">
          <FolderKanban className="mx-auto h-8 w-8 text-zinc-600" />
          <p className="mt-2 text-sm text-zinc-400">
            Henüz aktif projen yok. Yeni bir proje ekleyerek ilerlemeni takip et.
          </p>
          <Link
            href="/projects"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            Proje Oluştur
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {projects.map((project) => {
            const safeRepoUrl = sanitizeExternalUrl(project.repo_url);
            return (
              <div
                key={project.id}
                className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-[#09090b] p-4 transition hover:border-zinc-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/projects/${project.id}`}
                      className="truncate text-sm font-semibold text-white hover:text-emerald-400"
                    >
                      {project.title}
                    </Link>
                    {safeRepoUrl && (
                      <a
                        href={safeRepoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-zinc-500 hover:text-zinc-200"
                        title="GitHub Deposu"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-xs text-zinc-400">
                    {project.description || "Açıklama girilmedi."}
                  </p>

                  {project.tech_stack.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">
                      {project.tech_stack.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-zinc-500">
                      {formatShortDate(project.updated_at)}
                    </span>
                    <span className="font-semibold text-emerald-400">
                      %{project.progress_percent}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-indigo-500"
                      style={{ width: `${project.progress_percent}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
