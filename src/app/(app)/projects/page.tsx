import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProjectsClient } from "@/components/projects/ProjectsClient";
import { Project, Task } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  const supabase = await createClient();
  if (!supabase) redirect("/login");

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [projectsRes, tasksRes] = await Promise.all([
    supabase
      .from("projects")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("tasks")
      .select("id, project_id, is_completed")
      .eq("user_id", user.id),
  ]);

  const projects = (projectsRes.data ?? []) as Project[];
  const tasks = (tasksRes.data ?? []) as Pick<
    Task,
    "id" | "project_id" | "is_completed"
  >[];

  const countsByProject = new Map<
    string,
    { total: number; completed: number }
  >();
  for (const task of tasks) {
    const entry = countsByProject.get(task.project_id) ?? {
      total: 0,
      completed: 0,
    };
    entry.total += 1;
    if (task.is_completed) entry.completed += 1;
    countsByProject.set(task.project_id, entry);
  }

  const enriched = projects.map((project) => {
    const counts = countsByProject.get(project.id) ?? {
      total: 0,
      completed: 0,
    };
    return {
      ...project,
      totalTasks: counts.total,
      completedTasks: counts.completed,
    };
  });

  return <ProjectsClient userId={user.id} initialProjects={enriched} />;
}
