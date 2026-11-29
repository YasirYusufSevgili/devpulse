import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { computeTodayMinutes } from "@/lib/analytics";
import { FocusTimerProvider } from "@/components/focus/FocusTimerProvider";
import { AppShell } from "@/components/layout/AppShell";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { Profile, Project } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <SupabaseSetupNotice />
      </div>
    );
  }

  const supabase = await createClient();
  if (!supabase) {
    redirect("/login");
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const startOfWindow = new Date();
  startOfWindow.setDate(startOfWindow.getDate() - 2);

  const [profileRes, projectsRes, logsRes, sessionsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("projects")
      .select("id, title, status")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("study_logs")
      .select("duration_minutes, logged_at")
      .eq("user_id", user.id)
      .gte("logged_at", startOfWindow.toISOString()),
    supabase
      .from("focus_sessions")
      .select("duration_minutes, completed_at")
      .eq("user_id", user.id)
      .gte("completed_at", startOfWindow.toISOString()),
  ]);

  let profile = profileRes.data as Profile | null;
  if (!profile) {
    const fallbackUsername = `dev_${user.id.replace(/-/g, "").slice(0, 8)}`;
    const { data: createdProfile } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          username: fallbackUsername,
          daily_goal_minutes: 120,
          focus_areas: [],
          onboarding_completed: false,
        },
        { onConflict: "id" }
      )
      .select("*")
      .maybeSingle();
    profile = (createdProfile as Profile | null) ?? null;
  }

  if (profile && !profile.onboarding_completed) {
    redirect("/onboarding");
  }

  const projects = (projectsRes.data ?? []) as Pick<
    Project,
    "id" | "title" | "status"
  >[];
  const todayMinutes = computeTodayMinutes(
    logsRes.data ?? [],
    sessionsRes.data ?? []
  );

  return (
    <FocusTimerProvider
      userId={user.id}
      projects={projects}
      initialTodayMinutes={todayMinutes}
      dailyGoalMinutes={profile?.daily_goal_minutes ?? 120}
    >
      <AppShell profile={profile} userEmail={user.email ?? null}>
        {children}
      </AppShell>
    </FocusTimerProvider>
  );
}
