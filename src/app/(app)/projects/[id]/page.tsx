import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProjectDetailClient } from "@/components/projects/ProjectDetailClient";
import { FocusSession, Project, StudyLog, Task } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  if (!supabase) redirect("/login");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [projectRes, tasksRes, logsRes, sessionsRes] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("tasks")
      .select("*")
      .eq("project_id", id)
      .eq("user_id", user.id)
      .order("is_completed", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("study_logs")
      .select("id, title, category, duration_minutes, logged_at")
      .eq("project_id", id)
      .eq("user_id", user.id)
      .order("logged_at", { ascending: false })
      .limit(10),
    supabase
      .from("focus_sessions")
      .select("id, duration_minutes, completed_at")
      .eq("project_id", id)
      .eq("user_id", user.id)
      .order("completed_at", { ascending: false })
      .limit(10),
  ]);

  if (!projectRes.data) {
    notFound();
  }

  return (
    <ProjectDetailClient
      userId={user.id}
      initialProject={projectRes.data as Project}
      initialTasks={(tasksRes.data ?? []) as Task[]}
      studyLogs={
        (logsRes.data ?? []) as Pick<
          StudyLog,
          "id" | "title" | "category" | "duration_minutes" | "logged_at"
        >[]
      }
      focusSessions={
        (sessionsRes.data ?? []) as Pick<
          FocusSession,
          "id" | "duration_minutes" | "completed_at"
        >[]
      }
    />
  );
}
