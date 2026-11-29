import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StudyLogsClient } from "@/components/logs/StudyLogsClient";
import { Project, StudyLog } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function LogsPage() {
  const supabase = await createClient();
  if (!supabase) redirect("/login");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [logsRes, projectsRes] = await Promise.all([
    supabase
      .from("study_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("logged_at", { ascending: false }),
    supabase
      .from("projects")
      .select("id, title")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
  ]);

  return (
    <StudyLogsClient
      userId={user.id}
      initialLogs={(logsRes.data ?? []) as StudyLog[]}
      projects={(projectsRes.data ?? []) as Pick<Project, "id" | "title">[]}
    />
  );
}
